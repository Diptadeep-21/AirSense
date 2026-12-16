import asyncio
from datetime import datetime, timezone

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.data.connectors.cpcb_openaq import CPCBOpenAQConnector
from app.data.connectors.demo_generator import CITY_PROFILES

router = APIRouter(tags=["websocket"])
_connector = CPCBOpenAQConnector()


@router.websocket("/ws/live/{city_code}")
async def live_city_updates(websocket: WebSocket, city_code: str) -> None:
    await websocket.accept()
    profile = CITY_PROFILES.get(city_code, CITY_PROFILES["delhi"])
    try:
        while True:
            readings, origin = _connector.fetch_city_stations(
                city_code,
                [{
                    "id": f"ws-{city_code}",
                    "external_id": f"WS-{city_code.upper()}",
                    "lat": profile["center_lat"],
                    "lng": profile["center_lng"],
                    "bias": 1.0,
                }],
            )
            r = readings[0]
            ts = r["recorded_at"]
            await websocket.send_json({
                "event": "station_tick",
                "city_code": city_code,
                "aqi": r["aqi"],
                "aqi_category": r["aqi_category"],
                "pm25": r["pm25"],
                "wind_speed": r["wind_speed"],
                "wind_dir_deg": r["wind_dir_deg"],
                "data_origin": origin,
                "timestamp": ts.isoformat() if hasattr(ts, "isoformat") else datetime.now(timezone.utc).isoformat(),
            })
            await asyncio.sleep(15)
    except WebSocketDisconnect:
        return
