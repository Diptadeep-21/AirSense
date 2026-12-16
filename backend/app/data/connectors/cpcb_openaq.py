from datetime import datetime, timezone
from typing import Any, Dict, List

import httpx

from app.data.connectors.base import BaseConnector
from app.data.connectors.demo_generator import generate_synthetic_reading
from app.domain.aqi import compute_cpcb_aqi


class CPCBOpenAQConnector(BaseConnector):
    """
    Live Air Quality connector powered by Open-Meteo Air Quality + Weather APIs
    (and optional OpenAQ v3), with automatic circuit-breaker fallback.
    """

    def __init__(self):
        super().__init__(name="cpcb_openaq", cache_ttl_sec=300)

    def fetch_city_stations(self, city_code: str, stations: List[Dict[str, Any]]) -> tuple[List[Dict[str, Any]], str]:
        cache_key = f"airsense:cpcb:{city_code}"

        def _live() -> List[Dict[str, Any]]:
            if not stations:
                return []

            lats = ",".join(str(st["lat"]) for st in stations)
            lngs = ",".join(str(st["lng"]) for st in stations)

            aq_resp = httpx.get(
                "https://air-quality-api.open-meteo.com/v1/air-quality",
                params={
                    "latitude": lats,
                    "longitude": lngs,
                    "current": "pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,ozone",
                    "timezone": "Asia/Kolkata",
                },
                timeout=12.0,
            )
            aq_resp.raise_for_status()
            aq_json = aq_resp.json()
            aq_items = aq_json if isinstance(aq_json, list) else [aq_json]

            wx_resp = httpx.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": lats,
                    "longitude": lngs,
                    "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m",
                    "hourly": "boundary_layer_height",
                    "forecast_days": 1,
                    "timezone": "Asia/Kolkata",
                },
                timeout=12.0,
            )
            wx_resp.raise_for_status()
            wx_json = wx_resp.json()
            wx_items = wx_json if isinstance(wx_json, list) else [wx_json]

            now = datetime.now(timezone.utc)
            current_hour_idx = min(23, (now.hour + 5) % 24)
            out: List[Dict[str, Any]] = []

            for idx, st in enumerate(stations):
                aq_curr = aq_items[idx].get("current", {}) if idx < len(aq_items) else {}
                wx_curr = wx_items[idx].get("current", {}) if idx < len(wx_items) else {}
                blh_arr = wx_items[idx].get("hourly", {}).get("boundary_layer_height", []) if idx < len(wx_items) else []

                pm25 = aq_curr.get("pm2_5")
                pm10 = aq_curr.get("pm10")
                no2 = aq_curr.get("nitrogen_dioxide")
                so2 = aq_curr.get("sulphur_dioxide")
                co_ug = aq_curr.get("carbon_monoxide")
                co_mg = round(float(co_ug) / 1000.0, 2) if co_ug is not None else None
                o3 = aq_curr.get("ozone")

                aqi, category, _ = compute_cpcb_aqi(
                    pm25=pm25, pm10=pm10, no2=no2, so2=so2, co=co_mg, o3=o3
                )
                wind_kmh = float(wx_curr.get("wind_speed_10m") or 8.0)
                blh_val = (
                    float(blh_arr[current_hour_idx])
                    if len(blh_arr) > current_hour_idx and blh_arr[current_hour_idx] is not None
                    else 350.0
                )

                out.append({
                    "station_id": st["id"],
                    "recorded_at": now,
                    "pm25": round(float(pm25), 1) if pm25 is not None else None,
                    "pm10": round(float(pm10), 1) if pm10 is not None else None,
                    "no2": round(float(no2), 1) if no2 is not None else None,
                    "so2": round(float(so2), 1) if so2 is not None else None,
                    "co": co_mg,
                    "o3": round(float(o3), 1) if o3 is not None else None,
                    "aqi": aqi,
                    "aqi_category": category,
                    "wind_speed": round(wind_kmh / 3.6, 2),
                    "wind_dir_deg": round(float(wx_curr.get("wind_direction_10m") or 270.0), 1),
                    "temp_c": round(float(wx_curr.get("temperature_2m") or 25.0), 1),
                    "humidity_pct": round(float(wx_curr.get("relative_humidity_2m") or 60.0), 1),
                    "boundary_layer_m": round(blh_val, 1),
                    "quality_flag": "valid",
                    "data_origin": "live",
                })
            return out

        def _demo() -> List[Dict[str, Any]]:
            now = datetime.now(timezone.utc)
            out = []
            for st in stations:
                syn = generate_synthetic_reading(city_code, st["external_id"], now, st.get("bias", 1.0))
                syn["station_id"] = st["id"]
                out.append(syn)
            return out

        return self.fetch_with_resilience(cache_key, _live, _demo)
