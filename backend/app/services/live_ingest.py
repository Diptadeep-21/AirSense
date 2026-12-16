from datetime import datetime, timedelta, timezone
from typing import Dict

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.logging import get_logger
from app.data.connectors.cpcb_openaq import CPCBOpenAQConnector
from app.data.db import SessionLocal
from app.data.models import City, Station, StationReading
from app.services.quality import validate_and_clean_reading

logger = get_logger("live_ingest")
_connector = CPCBOpenAQConnector()
_LAST_SYNC_BY_CITY: Dict[str, datetime] = {}


def ensure_fresh_city_readings(db: Session, city_code: str, max_age_minutes: int = 15) -> None:
    """
    When AIR_DEMO_MODE is False, ensure the city's stations have fresh live readings
    (refreshing from Open-Meteo Air Quality & Weather at most once per max_age_minutes).
    """
    settings = get_settings()
    if settings.AIR_DEMO_MODE:
        return

    now = datetime.now(timezone.utc)
    last_mem = _LAST_SYNC_BY_CITY.get(city_code)
    if last_mem and (now - last_mem) < timedelta(minutes=max_age_minutes):
        return

    city = db.query(City).filter(City.code == city_code).first()
    if not city:
        return
    stations = db.query(Station).filter(Station.city_id == city.id).all()
    if not stations:
        return

    latest_db = (
        db.query(StationReading)
        .filter(StationReading.station_id == stations[0].id)
        .order_by(StationReading.recorded_at.desc())
        .first()
    )
    if (
        latest_db
        and latest_db.data_origin == "live"
        and (now - latest_db.recorded_at.replace(tzinfo=timezone.utc)) < timedelta(minutes=max_age_minutes)
    ):
        _LAST_SYNC_BY_CITY[city_code] = now
        return

    payload = [
        {"id": s.id, "external_id": s.external_id, "lat": s.lat, "lng": s.lng, "bias": 1.0}
        for s in stations
    ]
    readings, origin = _connector.fetch_city_stations(city_code, payload)
    for r in readings:
        cleaned = validate_and_clean_reading(r)
        db.add(StationReading(**cleaned))
    db.commit()
    _LAST_SYNC_BY_CITY[city_code] = now
    logger.info("live_ingest_synced", city=city_code, count=len(readings), origin=origin)


def refresh_all_cities_on_startup() -> None:
    settings = get_settings()
    if settings.AIR_DEMO_MODE:
        return
    db = SessionLocal()
    try:
        for c in db.query(City).filter(City.is_active == True).all():
            try:
                ensure_fresh_city_readings(db, c.code, max_age_minutes=15)
            except Exception as exc:
                logger.warning("startup_live_ingest_failed", city=c.code, error=str(exc))
    finally:
        db.close()
