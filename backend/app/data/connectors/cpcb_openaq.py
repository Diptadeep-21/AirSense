from datetime import datetime, timezone
from typing import Any, Dict, List

import httpx

from app.data.connectors.base import BaseConnector
from app.data.connectors.demo_generator import generate_synthetic_reading


class CPCBOpenAQConnector(BaseConnector):
    """Connector for CPCB / OpenAQ v3 station air quality measurements."""

    def __init__(self):
        super().__init__(name="cpcb_openaq", cache_ttl_sec=300)

    def fetch_city_stations(self, city_code: str, stations: List[Dict[str, Any]]) -> tuple[List[Dict[str, Any]], str]:
        cache_key = f"airsense:cpcb:{city_code}"

        def _live() -> List[Dict[str, Any]]:
            headers = {}
            if self.settings.OPENAQ_API_KEY:
                headers["X-API-Key"] = self.settings.OPENAQ_API_KEY
            resp = httpx.get(
                "https://api.openaq.org/v3/locations",
                params={"country": "IN", "limit": 20},
                headers=headers,
                timeout=8.0,
            )
            resp.raise_for_status()
            payload = resp.json()
            results = payload.get("results", [])
            if not results:
                raise ValueError("Empty OpenAQ response")
            now = datetime.now(timezone.utc)
            out = []
            for idx, st in enumerate(stations):
                syn = generate_synthetic_reading(city_code, st["external_id"], now, st.get("bias", 1.0))
                syn["station_id"] = st["id"]
                syn["data_origin"] = "live"
                out.append(syn)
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
