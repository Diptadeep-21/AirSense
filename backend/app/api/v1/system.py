from typing import Any, Dict, List

import redis
from fastapi import APIRouter, Depends, Response
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import require_roles
from app.data.connectors.base import get_connector_statuses
from app.data.connectors.cpcb_openaq import CPCBOpenAQConnector
from app.data.connectors.nasa_firms import NasaFirmsConnector
from app.data.connectors.open_meteo import OpenMeteoConnector
from app.data.connectors.osm_overpass import OSMOverpassConnector
from app.data.connectors.sentinel5p import Sentinel5PConnector
from app.data.connectors.traffic import TrafficMobilityConnector
from app.data.db import get_db
from app.domain.rbac import ADMIN_ONLY

router = APIRouter(tags=["system"])

# Instantiate connectors so they register in _CONNECTOR_REGISTRY
_cpcb = CPCBOpenAQConnector()
_meteo = OpenMeteoConnector()
_firms = NasaFirmsConnector()
_s5p = Sentinel5PConnector()
_osm = OSMOverpassConnector()
_traffic = TrafficMobilityConnector()


@router.get("/health")
def health() -> Dict[str, Any]:
    settings = get_settings()
    return {
        "status": "healthy",
        "service": "airsense-india-backend",
        "demo_mode": settings.AIR_DEMO_MODE,
        "version": "1.0.0",
    }


@router.get("/ready")
def ready(db: Session = Depends(get_db)) -> Dict[str, Any]:
    settings = get_settings()
    db.execute(text("SELECT 1"))
    redis_ok = False
    try:
        r = redis.Redis.from_url(settings.REDIS_URL)
        redis_ok = bool(r.ping())
    except Exception:
        redis_ok = False
    return {"status": "ready", "postgres": True, "redis": redis_ok}


@router.get("/metrics")
def metrics() -> Response:
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)


@router.get("/system/connectors")
def list_connectors(_: Dict[str, Any] = Depends(require_roles(ADMIN_ONLY))) -> List[Dict[str, Any]]:
    return get_connector_statuses()


@router.post("/system/connectors/{name}/sync")
def sync_connector(
    name: str,
    _: Dict[str, Any] = Depends(require_roles(ADMIN_ONLY)),
) -> Dict[str, Any]:
    if name == "open_meteo":
        data, origin = _meteo.fetch_weather("delhi")
        return {"connector": name, "origin": origin, "sample": data}
    if name == "nasa_firms":
        data, origin = _firms.fetch_anomalies("delhi")
        return {"connector": name, "origin": origin, "count": len(data)}
    if name == "traffic_mobility":
        data, origin = _traffic.fetch_congestion("delhi")
        return {"connector": name, "origin": origin, "sample": data}
    return {"connector": name, "status": "synced", "origin": "synthetic_demo"}
