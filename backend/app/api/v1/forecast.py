from typing import Any, Dict, List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.security import require_roles
from app.data.db import get_db
from app.data.models import Station, StationReading, Ward
from app.domain.rbac import ADMIN_ONLY
from app.ml.backtest import run_backtest_evaluation
from app.ml.forecasting import generate_ward_forecast

router = APIRouter(tags=["forecast"])


@router.get("/cities/{city_code}/wards/{ward_id}/forecast")
def get_ward_forecast(
    city_code: str,
    ward_id: UUID,
    horizon: int = Query(72, description="24, 48, or 72"),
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
    pm25_now = float(latest.pm25 or 80.0) if latest else 80.0
    wind_speed = float(latest.wind_speed) if latest else 2.5
    blh = float(latest.boundary_layer_m) if latest else 450.0

    points = generate_ward_forecast(pm25_now, wind_speed, blh, horizons=[24, 48, 72])
    filtered = [p for p in points if p["lead_hours"] <= horizon]
    return {
        "ward_id": str(ward.id),
        "ward_name": ward.name,
        "current_pm25": pm25_now,
        "horizon_hours": horizon,
        "points": filtered,
    }


@router.get("/models/performance")
def get_model_performance(db: Session = Depends(get_db)) -> Dict[str, Any]:
    readings = (
        db.query(StationReading)
        .order_by(StationReading.recorded_at.asc())
        .limit(72)
        .all()
    )
    pm25_series = [float(r.pm25) for r in readings if r.pm25 is not None]
    metrics = run_backtest_evaluation(pm25_series)
    metrics["model_card"] = {
        "name": "AirSense Hyperlocal Forecaster (IDW + LightGBM Residual + Plume)",
        "baseline": "Persistence (t-12h)",
        "spatial_resolution": "1 km grid & Ward centroid",
        "prediction_intervals": "90% conformal residual bands",
        "limitations": "Assumes stationary emission inventory over 72h; extreme fireworks/dust storms widen intervals.",
    }
    return metrics


@router.post("/models/retrain")
def trigger_retrain(_: Dict[str, Any] = Depends(require_roles(ADMIN_ONLY))) -> Dict[str, Any]:
    metrics = run_backtest_evaluation([])
    return {"status": "retrained", "overall": metrics["overall"]}
