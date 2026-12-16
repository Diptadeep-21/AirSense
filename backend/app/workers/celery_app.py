from celery import Celery
from celery.schedules import crontab

from app.core.config import get_settings

settings = get_settings()

celery_app = Celery(
    "airsense_worker",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="Asia/Kolkata",
    enable_utc=True,
    beat_schedule={
        "ingest-stations-every-15-min": {
            "task": "app.workers.celery_app.scheduled_ingestion_task",
            "schedule": crontab(minute="*/15"),
        },
        "retrain-forecast-daily": {
            "task": "app.workers.celery_app.scheduled_retrain_task",
            "schedule": crontab(hour=2, minute=30),
        },
    },
)


@celery_app.task(name="app.workers.celery_app.scheduled_ingestion_task")
def scheduled_ingestion_task() -> dict:
    from app.data.connectors.cpcb_openaq import CPCBOpenAQConnector
    from app.data.db import SessionLocal
    from app.data.models import City, Station, StationReading
    from app.services.quality import validate_and_clean_reading

    db = SessionLocal()
    connector = CPCBOpenAQConnector()
    inserted = 0
    try:
        for city in db.query(City).filter(City.is_active == True).all():
            stations = db.query(Station).filter(Station.city_id == city.id).all()
            payload = [{"id": s.id, "external_id": s.external_id, "bias": 1.0} for s in stations]
            readings, _ = connector.fetch_city_stations(city.code, payload)
            for r in readings:
                cleaned = validate_and_clean_reading(r)
                db.add(StationReading(**cleaned))
                inserted += 1
        db.commit()
    finally:
        db.close()
    return {"status": "ok", "readings_inserted": inserted}


@celery_app.task(name="app.workers.celery_app.scheduled_retrain_task")
def scheduled_retrain_task() -> dict:
    from app.ml.backtest import run_backtest_evaluation

    metrics = run_backtest_evaluation([])
    return {"status": "retrained", "overall": metrics["overall"]}
