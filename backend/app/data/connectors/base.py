import json
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Callable, Dict, Optional, TypeVar

import redis
from pydantic import BaseModel

from app.core.config import get_settings
from app.core.logging import get_logger
from app.core.metrics import INGESTION_RUNS_TOTAL

logger = get_logger("connectors")
T = TypeVar("T", bound=BaseModel)


class CircuitState(str, Enum):
    CLOSED = "closed"
    OPEN = "open"
    HALF_OPEN = "half_open"


@dataclass
class CircuitBreaker:
    """Per-source circuit breaker with automatic half-open recovery."""

    name: str
    failure_threshold: int = 3
    recovery_timeout_sec: int = 60
    failure_count: int = 0
    state: CircuitState = CircuitState.CLOSED
    last_failure_ts: float = 0.0

    def allow_request(self) -> bool:
        if self.state == CircuitState.CLOSED:
            return True
        if self.state == CircuitState.OPEN:
            if time.time() - self.last_failure_ts >= self.recovery_timeout_sec:
                self.state = CircuitState.HALF_OPEN
                return True
            return False
        return True

    def record_success(self) -> None:
        self.failure_count = 0
        self.state = CircuitState.CLOSED

    def record_failure(self) -> None:
        self.failure_count += 1
        self.last_failure_ts = time.time()
        if self.failure_count >= self.failure_threshold:
            self.state = CircuitState.OPEN
            logger.warning("circuit_opened", connector=self.name, failures=self.failure_count)


@dataclass
class ConnectorStatus:
    name: str
    circuit_state: str
    last_sync: Optional[str]
    last_origin: str
    last_error: Optional[str] = None
    records_fetched: int = 0


_CONNECTOR_REGISTRY: Dict[str, "BaseConnector"] = {}


def get_connector_statuses() -> list[Dict[str, Any]]:
    return [
        {
            "name": c.name,
            "circuit_state": c.breaker.state.value,
            "last_sync": c.last_sync,
            "last_origin": c.last_origin,
            "last_error": c.last_error,
            "records_fetched": c.records_fetched,
        }
        for c in _CONNECTOR_REGISTRY.values()
    ]


class BaseConnector:
    """Modular ingestion connector with retry, Redis cache, circuit breaker, and demo fallback."""

    def __init__(self, name: str, cache_ttl_sec: int = 300):
        self.name = name
        self.cache_ttl_sec = cache_ttl_sec
        self.breaker = CircuitBreaker(name=name)
        self.last_sync: Optional[str] = None
        self.last_origin: str = "synthetic_demo"
        self.last_error: Optional[str] = None
        self.records_fetched: int = 0
        self.settings = get_settings()
        self._redis: Optional[redis.Redis] = None
        _CONNECTOR_REGISTRY[name] = self

    def _get_redis(self) -> Optional[redis.Redis]:
        if self._redis is None:
            try:
                self._redis = redis.Redis.from_url(self.settings.REDIS_URL, decode_responses=True)
                self._redis.ping()
            except Exception:
                self._redis = None
        return self._redis

    def fetch_with_resilience(
        self,
        cache_key: str,
        live_fn: Callable[[], Any],
        demo_fn: Callable[[], Any],
    ) -> tuple[Any, str]:
        """
        Execute live_fn with retries and circuit breaker; fall back to cache or demo_fn.
        Returns (data, data_origin).
        """
        if self.settings.AIR_DEMO_MODE:
            data = demo_fn()
            self._record_run("synthetic_demo", len(data) if isinstance(data, list) else 1)
            return data, "synthetic_demo"

        r = self._get_redis()
        if self.breaker.allow_request():
            for attempt in range(3):
                try:
                    data = live_fn()
                    self.breaker.record_success()
                    self.last_error = None
                    if r:
                        try:
                            r.setex(cache_key, self.cache_ttl_sec, json.dumps(data, default=str))
                        except Exception:
                            pass
                    self._record_run("live", len(data) if isinstance(data, list) else 1)
                    return data, "live"
                except Exception as exc:
                    self.last_error = str(exc)
                    time.sleep(0.3 * (2**attempt))
            self.breaker.record_failure()

        # Fallback 1: cached response
        if r:
            try:
                cached = r.get(cache_key)
                if cached:
                    data = json.loads(cached)
                    self._record_run("cached", len(data) if isinstance(data, list) else 1)
                    return data, "cached"
            except Exception:
                pass

        # Fallback 2: synthetic demo data
        data = demo_fn()
        self._record_run("synthetic_demo", len(data) if isinstance(data, list) else 1)
        return data, "synthetic_demo"

    def _record_run(self, origin: str, count: int) -> None:
        self.last_sync = datetime.now(timezone.utc).isoformat()
        self.last_origin = origin
        self.records_fetched = count
        INGESTION_RUNS_TOTAL.labels(connector=self.name, origin=origin).inc()
