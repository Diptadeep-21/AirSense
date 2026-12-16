from typing import Any, Dict
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.data.db import get_db
from app.data.models import Station, StationReading, VulnerableSite, Ward
from app.domain.aqi import get_aqi_category
from app.domain.risk import compute_ward_health_risk
from app.services.advisory_i18n import SUPPORTED_LANGUAGES, LLMProvider, build_channel_payloads

router = APIRouter(tags=["citizen"])
_llm = LLMProvider()


class ChannelSimRequest(BaseModel):
    ward_id: UUID
    lang: str = "en"


@router.get("/citizen/languages")
def list_languages() -> Dict[str, str]:
    return SUPPORTED_LANGUAGES


@router.get("/citizen/wards/{ward_id}/advisory")
def get_ward_advisory(
    ward_id: UUID,
    lang: str = Query("en", description="en, hi, bn, ta, kn, mr"),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    ward = db.query(Ward).filter(Ward.id == ward_id).first()
    if not ward:
        raise HTTPException(status_code=404, detail="Ward not found")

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
    text, gen_mode = _llm.generate_advisory(ward.name, aqi, cat.name, risk_level, lang)
    payloads = build_channel_payloads(ward.name, aqi, risk_level, text, lang)

    return {
        "ward_id": str(ward.id),
        "ward_name": ward.name,
        "aqi": aqi,
        "aqi_category": cat.name,
        "aqi_color": cat.color,
        "risk_score": risk_score,
        "risk_level": risk_level,
        "language": lang if lang in SUPPORTED_LANGUAGES else "en",
        "advisory_text": text,
        "generation_mode": gen_mode,
        "data_origin": latest.data_origin if latest else "synthetic_demo",
        "channel_payloads": payloads,
    }


@router.post("/citizen/simulate-channel")
def simulate_channel(req: ChannelSimRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    adv = get_ward_advisory(req.ward_id, lang=req.lang, db=db)
    return {
        "ward_name": adv["ward_name"],
        "language": adv["language"],
        "risk_level": adv["risk_level"],
        "channel_payloads": adv["channel_payloads"],
    }
