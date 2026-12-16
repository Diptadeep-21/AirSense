import json
from typing import Any, Dict, List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.data.connectors.nasa_firms import NasaFirmsConnector
from app.data.db import get_db
from app.data.models import (
    City,
    EmissionSource,
    GridCell,
    Station,
    StationReading,
    VulnerableSite,
    Ward,
)
from app.domain.aqi import get_aqi_category
from app.domain.risk import compute_ward_health_risk
from app.ml.forecasting import gaussian_plume_dispersion_factor, idw_interpolate
from app.services.export import stations_to_csv
from app.services.live_ingest import ensure_fresh_city_readings

router = APIRouter(tags=["cities"])
_firms = NasaFirmsConnector()


@router.get("/cities")
def list_cities(db: Session = Depends(get_db)) -> List[Dict[str, Any]]:
    cities = db.query(City).filter(City.is_active == True).all()
    out = []
    for c in cities:
        ensure_fresh_city_readings(db, c.code)
        stations = db.query(Station).filter(Station.city_id == c.id).all()
        aqis = []
        latest_ts = None
        origin = "synthetic_demo"
        for st in stations:
            r = (
                db.query(StationReading)
                .filter(StationReading.station_id == st.id)
                .order_by(StationReading.recorded_at.desc())
                .first()
            )
            if r:
                aqis.append(r.aqi)
                latest_ts = r.recorded_at.isoformat()
                origin = r.data_origin
        avg_aqi = int(round(sum(aqis) / len(aqis))) if aqis else 0
        cat = get_aqi_category(avg_aqi)
        out.append({
            "id": str(c.id),
            "code": c.code,
            "name": c.name,
            "state": c.state,
            "center_lat": c.center_lat,
            "center_lng": c.center_lng,
            "avg_aqi": avg_aqi,
            "aqi_category": cat.name,
            "aqi_color": cat.color,
            "station_count": len(stations),
            "last_updated": latest_ts,
            "data_origin": origin,
        })
    return out


@router.get("/cities/{city_code}/wards")
def get_city_wards(city_code: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    city = db.query(City).filter(City.code == city_code).first()
    if not city:
        raise HTTPException(status_code=404, detail="City not found")

    rows = (
        db.query(Ward, func.ST_AsGeoJSON(Ward.boundary).label("geojson"))
        .filter(Ward.city_id == city.id)
        .all()
    )
    features = []
    for ward, geojson_str in rows:
        st = db.query(Station).filter(Station.ward_id == ward.id).first()
        latest = None
        if st:
            latest = (
                db.query(StationReading)
                .filter(StationReading.station_id == st.id)
                .order_by(StationReading.recorded_at.desc())
                .first()
            )
        aqi = latest.aqi if latest else 120
        cat = get_aqi_category(aqi)
        vuln_count = db.query(VulnerableSite).filter(VulnerableSite.ward_id == ward.id).count()
        risk_score, risk_level = compute_ward_health_risk(aqi, vuln_count, ward.elderly_ratio, ward.outdoor_worker_ratio)
        features.append({
            "type": "Feature",
            "geometry": json.loads(geojson_str),
            "properties": {
                "id": str(ward.id),
                "ward_code": ward.ward_code,
                "name": ward.name,
                "centroid_lat": ward.centroid_lat,
                "centroid_lng": ward.centroid_lng,
                "population": ward.population,
                "aqi": aqi,
                "aqi_category": cat.name,
                "aqi_color": cat.color,
                "pm25": latest.pm25 if latest else None,
                "risk_score": risk_score,
                "risk_level": risk_level,
                "data_origin": latest.data_origin if latest else "synthetic_demo",
            },
        })
    return {"type": "FeatureCollection", "features": features}


@router.get("/cities/{city_code}/stations")
def get_city_stations(city_code: str, db: Session = Depends(get_db)) -> List[Dict[str, Any]]:
    city = db.query(City).filter(City.code == city_code).first()
    if not city:
        raise HTTPException(status_code=404, detail="City not found")
    ensure_fresh_city_readings(db, city_code)
    stations = db.query(Station).filter(Station.city_id == city.id).all()
    wards = {w.id: w.name for w in db.query(Ward).filter(Ward.city_id == city.id).all()}
    out = []
    for st in stations:
        r = (
            db.query(StationReading)
            .filter(StationReading.station_id == st.id)
            .order_by(StationReading.recorded_at.desc())
            .first()
        )
        cat = get_aqi_category(r.aqi if r else 0)
        out.append({
            "id": str(st.id),
            "external_id": st.external_id,
            "name": st.name,
            "ward_id": str(st.ward_id) if st.ward_id else None,
            "ward_name": wards.get(st.ward_id, ""),
            "lat": st.lat,
            "lng": st.lng,
            "status": st.status,
            "aqi": r.aqi if r else 0,
            "aqi_category": cat.name,
            "aqi_color": cat.color,
            "pm25": r.pm25 if r else None,
            "pm10": r.pm10 if r else None,
            "no2": r.no2 if r else None,
            "so2": r.so2 if r else None,
            "co": r.co if r else None,
            "o3": r.o3 if r else None,
            "wind_speed": r.wind_speed if r else 2.5,
            "wind_dir_deg": r.wind_dir_deg if r else 270.0,
            "temp_c": r.temp_c if r else 25.0,
            "humidity_pct": r.humidity_pct if r else 60.0,
            "boundary_layer_m": r.boundary_layer_m if r else 450.0,
            "quality_flag": r.quality_flag if r else "valid",
            "data_origin": r.data_origin if r else "synthetic_demo",
            "recorded_at": r.recorded_at.isoformat() if r else None,
        })
    return out


@router.get("/cities/{city_code}/stations/{station_id}/history")
def get_station_history(
    city_code: str,
    station_id: UUID,
    hours: int = Query(72, ge=6, le=168),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    rows = (
        db.query(StationReading)
        .filter(StationReading.station_id == station_id)
        .order_by(StationReading.recorded_at.desc())
        .limit(max(1, hours // 3 + 1))
        .all()
    )
    rows.reverse()
    return [
        {
            "recorded_at": r.recorded_at.isoformat(),
            "pm25": r.pm25,
            "pm10": r.pm10,
            "no2": r.no2,
            "aqi": r.aqi,
            "aqi_category": r.aqi_category,
            "quality_flag": r.quality_flag,
            "data_origin": r.data_origin,
        }
        for r in rows
    ]


@router.get("/cities/{city_code}/heatmap")
def get_city_heatmap(
    city_code: str,
    horizon: int = Query(0, description="0=now, 24, 48, 72 hours ahead"),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    city = db.query(City).filter(City.code == city_code).first()
    if not city:
        raise HTTPException(status_code=404, detail="City not found")

    stations_data = get_city_stations(city_code, db)
    cells = (
        db.query(GridCell, func.ST_AsGeoJSON(GridCell.geom).label("geojson"))
        .filter(GridCell.city_id == city.id)
        .all()
    )
    horizon_mult = 1.0 + (0.06 if horizon == 24 else (0.10 if horizon == 48 else (0.04 if horizon == 72 else 0.0)))
    features = []
    for cell, geojson_str in cells:
        base_pm25 = idw_interpolate(cell.centroid_lat, cell.centroid_lng, stations_data)
        avg_ws = sum(s["wind_speed"] for s in stations_data) / max(1, len(stations_data))
        avg_blh = sum(s["boundary_layer_m"] for s in stations_data) / max(1, len(stations_data))
        disp = gaussian_plume_dispersion_factor(avg_ws, avg_blh)
        pm25 = round(base_pm25 * (0.9 + 0.1 * disp) * horizon_mult, 1)
        aqi = int(min(500, max(15, round(pm25 * 2.1))))
        cat = get_aqi_category(aqi)
        features.append({
            "type": "Feature",
            "geometry": json.loads(geojson_str),
            "properties": {
                "cell_code": cell.cell_code,
                "pm25": pm25,
                "aqi": aqi,
                "aqi_category": cat.name,
                "aqi_color": cat.color,
                "horizon_hours": horizon,
            },
        })
    return {"type": "FeatureCollection", "features": features}


@router.get("/cities/{city_code}/sources")
def get_emission_sources(city_code: str, db: Session = Depends(get_db)) -> List[Dict[str, Any]]:
    city = db.query(City).filter(City.code == city_code).first()
    if not city:
        raise HTTPException(status_code=404, detail="City not found")
    sources = db.query(EmissionSource).filter(EmissionSource.city_id == city.id).all()
    return [
        {
            "id": str(s.id),
            "ward_id": str(s.ward_id) if s.ward_id else None,
            "name": s.name,
            "category": s.category,
            "lat": s.lat,
            "lng": s.lng,
            "compliance_status": s.compliance_status,
            "violation_count": s.violation_count,
            "metadata": s.metadata_json,
        }
        for s in sources
    ]


@router.get("/cities/{city_code}/thermal-anomalies")
def get_thermal_anomalies(city_code: str) -> List[Dict[str, Any]]:
    data, _ = _firms.fetch_anomalies(city_code)
    return data


@router.get("/cities/{city_code}/vulnerable-sites")
def get_vulnerable_sites(city_code: str, db: Session = Depends(get_db)) -> List[Dict[str, Any]]:
    city = db.query(City).filter(City.code == city_code).first()
    if not city:
        raise HTTPException(status_code=404, detail="City not found")
    sites = db.query(VulnerableSite).filter(VulnerableSite.city_id == city.id).all()
    return [
        {
            "id": str(v.id),
            "ward_id": str(v.ward_id) if v.ward_id else None,
            "name": v.name,
            "site_type": v.site_type,
            "lat": v.lat,
            "lng": v.lng,
            "capacity_estimate": v.capacity_estimate,
        }
        for v in sites
    ]


@router.get("/export/stations.csv")
def export_stations_csv(city_code: str = "delhi", db: Session = Depends(get_db)) -> Response:
    rows = get_city_stations(city_code, db)
    csv_data = stations_to_csv(rows)
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={city_code}_stations.csv"},
    )


@router.get("/export/wards.geojson")
def export_wards_geojson(city_code: str = "delhi", db: Session = Depends(get_db)) -> Response:
    fc = get_city_wards(city_code, db)
    return Response(
        content=json.dumps(fc),
        media_type="application/geo+json",
        headers={"Content-Disposition": f"attachment; filename={city_code}_wards.geojson"},
    )
