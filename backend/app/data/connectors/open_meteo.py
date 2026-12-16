from datetime import datetime, timezone
from typing import Any, Dict

import httpx

from app.data.connectors.base import BaseConnector
from app.data.connectors.demo_generator import CITY_PROFILES, generate_synthetic_reading


class OpenMeteoConnector(BaseConnector):
    """Connector for Open-Meteo meteorological & boundary-layer data."""

    def __init__(self):
        super().__init__(name="open_meteo", cache_ttl_sec=600)

    def fetch_weather(self, city_code: str) -> tuple[Dict[str, Any], str]:
        profile = CITY_PROFILES.get(city_code, CITY_PROFILES["delhi"])
        cache_key = f"airsense:meteo:{city_code}"

        def _live() -> Dict[str, Any]:
            resp = httpx.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": profile["center_lat"],
                    "longitude": profile["center_lng"],
                    "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation",
                    "hourly": "boundary_layer_height",
                    "forecast_days": 1,
                    "timezone": "Asia/Kolkata",
                },
                timeout=8.0,
            )
            resp.raise_for_status()
            data = resp.json()
            curr = data.get("current", {})
            blh_list = data.get("hourly", {}).get("boundary_layer_height", [450.0])
            idx = min(23, (datetime.now(timezone.utc).hour + 5) % 24)
            blh_val = blh_list[idx] if len(blh_list) > idx and blh_list[idx] is not None else 450.0
            wind_kmh = float(curr.get("wind_speed_10m", profile["base_wind_speed"] * 3.6))
            return {
                "temp_c": curr.get("temperature_2m", profile["base_temp"]),
                "humidity_pct": curr.get("relative_humidity_2m", profile["base_humidity"]),
                "wind_speed": round(wind_kmh / 3.6, 2),
                "wind_dir_deg": curr.get("wind_direction_10m", profile["base_wind_dir"]),
                "precipitation_mm": curr.get("precipitation", 0.0),
                "boundary_layer_m": float(blh_val),
                "data_origin": "live",
            }

        def _demo() -> Dict[str, Any]:
            syn = generate_synthetic_reading(city_code, f"meteo-{city_code}", datetime.now(timezone.utc))
            return {
                "temp_c": syn["temp_c"],
                "humidity_pct": syn["humidity_pct"],
                "wind_speed": syn["wind_speed"],
                "wind_dir_deg": syn["wind_dir_deg"],
                "precipitation_mm": 0.0,
                "boundary_layer_m": syn["boundary_layer_m"],
                "data_origin": "synthetic_demo",
            }

        return self.fetch_with_resilience(cache_key, _live, _demo)
