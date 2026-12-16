from datetime import datetime, timezone
from typing import Any, Dict

from app.data.connectors.base import BaseConnector
from app.data.connectors.demo_generator import generate_synthetic_traffic_density


class TrafficMobilityConnector(BaseConnector):
    """Pluggable traffic/mobility density adapter with rush-hour synthetic generator."""

    def __init__(self):
        super().__init__(name="traffic_mobility", cache_ttl_sec=300)

    def fetch_congestion(self, city_code: str) -> tuple[Dict[str, Any], str]:
        cache_key = f"airsense:traffic:{city_code}"

        def _live() -> Dict[str, Any]:
            raise RuntimeError("No live traffic feed configured")

        def _demo() -> Dict[str, Any]:
            return generate_synthetic_traffic_density(city_code, datetime.now(timezone.utc))

        return self.fetch_with_resilience(cache_key, _live, _demo)
