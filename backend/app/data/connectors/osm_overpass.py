from typing import Any, Dict

from app.data.connectors.base import BaseConnector
from app.data.connectors.demo_generator import CITY_PROFILES


class OSMOverpassConnector(BaseConnector):
    """Connector for OpenStreetMap Overpass geospatial land-use & road-network metadata."""

    def __init__(self):
        super().__init__(name="osm_overpass", cache_ttl_sec=86400)

    def fetch_landuse_summary(self, city_code: str) -> tuple[Dict[str, Any], str]:
        profile = CITY_PROFILES.get(city_code, CITY_PROFILES["delhi"])
        cache_key = f"airsense:osm:{city_code}"

        def _live() -> Dict[str, Any]:
            raise RuntimeError("Using pre-seeded PostGIS OSM layers")

        def _demo() -> Dict[str, Any]:
            return {
                "city_code": city_code,
                "major_road_km": round(profile["density_per_km2"] * 0.04, 1),
                "industrial_area_pct": round(profile["source_mix"]["industrial"] * 45.0, 1),
                "green_cover_pct": 18.5 if city_code == "bengaluru" else 11.2,
                "data_origin": "synthetic_demo",
            }

        return self.fetch_with_resilience(cache_key, _live, _demo)
