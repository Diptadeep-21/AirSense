from typing import Any, Dict, List

import httpx

from app.data.connectors.base import BaseConnector
from app.data.connectors.demo_generator import CITY_PROFILES, generate_synthetic_thermal_anomalies


class NasaFirmsConnector(BaseConnector):
    """Connector for NASA FIRMS fire & thermal anomaly hotspots."""

    def __init__(self):
        super().__init__(name="nasa_firms", cache_ttl_sec=900)

    def fetch_anomalies(self, city_code: str) -> tuple[List[Dict[str, Any]], str]:
        profile = CITY_PROFILES.get(city_code, CITY_PROFILES["delhi"])
        cache_key = f"airsense:firms:{city_code}"

        def _live() -> List[Dict[str, Any]]:
            if not self.settings.NASA_FIRMS_MAP_KEY:
                raise ValueError("NASA_FIRMS_MAP_KEY not configured")
            lat, lng = profile["center_lat"], profile["center_lng"]
            bbox = f"{lng-0.25},{lat-0.25},{lng+0.25},{lat+0.25}"
            url = f"https://firms.modaps.eosdis.nasa.gov/api/area/csv/{self.settings.NASA_FIRMS_MAP_KEY}/VIIRS_SNPP_NRT/{bbox}/1"
            resp = httpx.get(url, timeout=10.0)
            resp.raise_for_status()
            lines = [ln for ln in resp.text.strip().splitlines()[1:] if ln]
            out = []
            for idx, ln in enumerate(lines[:20]):
                parts = ln.split(",")
                out.append({
                    "id": f"firms-live-{idx+1}",
                    "lat": float(parts[0]),
                    "lng": float(parts[1]),
                    "brightness_k": float(parts[2]),
                    "frp_mw": float(parts[12]) if len(parts) > 12 else 25.0,
                    "confidence": "high",
                    "detected_at": f"{parts[5]}T{parts[6]}Z" if len(parts) > 6 else "",
                    "source": "NASA FIRMS VIIRS",
                    "data_origin": "live",
                })
            return out

        def _demo() -> List[Dict[str, Any]]:
            return generate_synthetic_thermal_anomalies(city_code)

        return self.fetch_with_resilience(cache_key, _live, _demo)
