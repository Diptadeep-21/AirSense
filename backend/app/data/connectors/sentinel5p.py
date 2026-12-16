from typing import Any, Dict

from app.data.connectors.base import BaseConnector
from app.data.connectors.demo_generator import CITY_PROFILES


class Sentinel5PConnector(BaseConnector):
    """Connector for Copernicus Sentinel-5P Tropospheric NO2 / CO / Aerosol Index."""

    def __init__(self):
        super().__init__(name="sentinel5p", cache_ttl_sec=3600)

    def fetch_column_summary(self, city_code: str) -> tuple[Dict[str, Any], str]:
        profile = CITY_PROFILES.get(city_code, CITY_PROFILES["delhi"])
        cache_key = f"airsense:s5p:{city_code}"

        def _live() -> Dict[str, Any]:
            # Copernicus Data Space OData/Process API integration hook
            raise RuntimeError("Sentinel-5P live credentials not configured; falling back cleanly")

        def _demo() -> Dict[str, Any]:
            return {
                "city_code": city_code,
                "no2_trop_mol_m2": round(0.00014 * (profile["base_no2"] / 50.0), 6),
                "co_column_mol_m2": round(0.036 * (profile["base_pm25"] / 80.0), 4),
                "aerosol_index": round(1.2 * (profile["base_pm10"] / 140.0), 2),
                "data_origin": "synthetic_demo",
            }

        return self.fetch_with_resilience(cache_key, _live, _demo)
