import asyncio
from datetime import datetime, timezone

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.data.connectors.demo_generator import generate_synthetic_reading

router = APIRouter(tags=["websocket"])


@router.websocket("/ws/live/{city_code}")
async def live_city_updates(websocket: WebSocket, city_code: str) -> None:
    await websocket.accept()
    try:
        while True:
            reading = generate_synthetic_reading(
                city_code=city_code,
                station_external_id=f"WS-{city_code.upper()}",
                ts=datetime.now(timezone.utc),
            )
            await websocket.send_json({
                "event": "station_tick",
                "city_code": city_code,
                "aqi": reading["aqi"],
                "aqi_category": reading["aqi_category"],
                "pm25": reading["pm25"],
                "wind_speed": reading["wind_speed"],
                "wind_dir_deg": reading["wind_dir_deg"],
                "data_origin": "synthetic_demo",
                "timestamp": reading["recorded_at"].isoformat(),
            })
            await asyncio.sleep(10)
    except WebSocketDisconnect:
        return
