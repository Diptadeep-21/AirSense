import time
import uuid
from typing import Any, Dict, Optional

from sqlalchemy.orm import Session

from app.core.metrics import AGENT_DECISIONS_TOTAL
from app.data.models import AgentDecisionLog


class BaseAgent:
    """Base class for separable AirSense agents with decision traceability."""

    name: str = "BaseAgent"

    def log_decision(
        self,
        db: Session,
        query_or_trigger: str,
        tools_called: Dict[str, Any],
        cited_sources: Dict[str, Any],
        decision_summary: str,
        start_ts: float,
        user_id: Optional[uuid.UUID] = None,
    ) -> uuid.UUID:
        latency_ms = round((time.perf_counter() - start_ts) * 1000.0, 2)
        entry = AgentDecisionLog(
            user_id=user_id,
            agent_name=self.name,
            query_or_trigger=query_or_trigger,
            tools_called=tools_called,
            cited_sources=cited_sources,
            decision_summary=decision_summary,
            latency_ms=latency_ms,
        )
        db.add(entry)
        db.commit()
        db.refresh(entry)
        AGENT_DECISIONS_TOTAL.labels(agent_name=self.name).inc()
        return entry.id
