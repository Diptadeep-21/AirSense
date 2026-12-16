from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.security import require_roles
from app.data.db import get_db
from app.data.models import City, EmissionSource, Intervention, Station, StationReading
from app.domain.rbac import ADMIN_AND_CITY
from app.ml.interventions import find_comparable_cities

router = APIRouter(tags=["compare"])


@router.get("/compare/cities")
def compare_cities(
    city_codes: str = Query("delhi,mumbai,kolkata,bengaluru,chennai"),
    db: Session = Depends(get_db),
    _: Dict[str, Any] = Depends(require_roles(ADMIN_AND_CITY)),
) -> List[Dict[str, Any]]:
    codes = [c.strip() for c in city_codes.split(",") if c.strip()]
    out = []
    for code in codes:
        city = db.query(City).filter(City.code == code).first()
        if not city:
            continue
        stations = db.query(Station).filter(Station.city_id == city.id).all()
        station_ids = [s.id for s in stations]
        readings = (
            db.query(StationReading)
            .filter(StationReading.station_id.in_(station_ids))
            .order_by(StationReading.recorded_at.desc())
            .limit(120)
            .all()
        )
        avg_aqi = int(round(sum(r.aqi for r in readings) / len(readings))) if readings else 0
        bad_readings_pct = round(sum(1 for r in readings if r.aqi > 200) / max(1, len(readings)) * 100.0, 1)
        estimated_bad_days_yr = int(round((bad_readings_pct / 100.0) * 365 * 0.65))

        sources = db.query(EmissionSource).filter(EmissionSource.city_id == city.id).all()
        compliant = sum(1 for s in sources if s.compliance_status == "compliant")
        compliance_pct = round(compliant / max(1, len(sources)) * 100.0, 1)

        out.append({
            "city_code": city.code,
            "city_name": city.name,
            "state": city.state,
            "avg_aqi": avg_aqi,
            "bad_days_est": estimated_bad_days_yr,
            "compliance_pct": compliance_pct,
            "source_mix": city.config.get("source_mix", {}),
        })
    return out


@router.get("/compare/cities/{city_code}/comparable")
def comparable_cities(
    city_code: str,
    _: Dict[str, Any] = Depends(require_roles(ADMIN_AND_CITY)),
) -> List[Dict[str, Any]]:
    matches = find_comparable_cities(city_code)
    if not matches:
        raise HTTPException(status_code=404, detail="City not found")
    return matches


@router.get("/compare/interventions")
def list_interventions(
    db: Session = Depends(get_db),
    _: Dict[str, Any] = Depends(require_roles(ADMIN_AND_CITY)),
) -> List[Dict[str, Any]]:
    cities = {c.id: c for c in db.query(City).all()}
    rows = db.query(Intervention).all()
    return [
        {
            "id": str(inv.id),
            "city_code": cities[inv.city_id].code if inv.city_id in cities else "",
            "city_name": cities[inv.city_id].name if inv.city_id in cities else "",
            "title": inv.title,
            "category": inv.category,
            "start_date": inv.start_date.isoformat(),
            "end_date": inv.end_date.isoformat() if inv.end_date else None,
            "estimated_pm25_reduction": inv.estimated_pm25_reduction,
            "did_effect_pct": inv.did_effect_pct,
            "p_value": inv.p_value,
            "summary": inv.summary,
        }
        for inv in rows
    ]
