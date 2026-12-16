from datetime import datetime, timezone
from typing import Any, Dict
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.data.connectors.nasa_firms import NasaFirmsConnector
from app.data.connectors.traffic import TrafficMobilityConnector
from app.data.db import get_db
from app.data.models import City, EmissionSource, Station, StationReading, Ward
from app.ml.attribution import compute_ward_attribution

router = APIRouter(tags=["attribution"])
_firms = NasaFirmsConnector()
_traffic = TrafficMobilityConnector()


@router.get("/cities/{city_code}/wards/{ward_id}/attribution")
def get_ward_attribution(city_code: str, ward_id: UUID, db: Session = Depends(get_db)) -> Dict[str, Any]:
    city = db.query(City).filter(City.code == city_code).first()
    ward = db.query(Ward).filter(Ward.id == ward_id).first()
    if not city or not ward:
        raise HTTPException(status_code=404, detail="City or Ward not found")

    st = db.query(Station).filter(Station.ward_id == ward.id).first()
    latest = None
    if st:
        latest = (
            db.query(StationReading)
            .filter(StationReading.station_id == st.id)
            .order_by(StationReading.recorded_at.desc())
            .first()
        )

    sources = [
        {"lat": s.lat, "lng": s.lng, "category": s.category, "compliance_status": s.compliance_status}
        for s in db.query(EmissionSource).filter(EmissionSource.city_id == city.id).all()
    ]
    anomalies, _ = _firms.fetch_anomalies(city_code)
    traffic_data, _ = _traffic.fetch_congestion(city_code)

    result = compute_ward_attribution(
        city_code=city.code,
        ward_name=ward.name,
        ward_lat=ward.centroid_lat,
        ward_lng=ward.centroid_lng,
        pm25=float(latest.pm25 or 80.0) if latest else 80.0,
        pm10=float(latest.pm10 or 140.0) if latest else 140.0,
        no2=float(latest.no2 or 48.0) if latest else 48.0,
        so2=float(latest.so2 or 15.0) if latest else 15.0,
        wind_speed=float(latest.wind_speed) if latest else 2.5,
        wind_dir_deg=float(latest.wind_dir_deg) if latest else 270.0,
        hour=datetime.now(timezone.utc).hour,
        sources=sources,
        thermal_anomalies_count=len(anomalies),
        traffic_congestion=float(traffic_data.get("congestion_index", 0.6)),
    )
    result["ward_id"] = str(ward.id)
    result["ward_name"] = ward.name
    result["computed_at"] = datetime.now(timezone.utc).isoformat()
    return result
