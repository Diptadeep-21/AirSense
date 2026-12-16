from typing import Any, Dict, List
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.agents.orchestrator import OrchestratorAgent
from app.core.security import require_roles
from app.data.db import get_db
from app.data.models import AgentDecisionLog
from app.domain.rbac import ADMIN_AND_CITY, ENFORCEMENT_AND_CITY

router = APIRouter(tags=["assistant"])
_orchestrator = OrchestratorAgent()


class AskRequest(BaseModel):
    question: str
    city_code: str = "delhi"


@router.post("/assistant/ask")
def ask_airsense(
    req: AskRequest,
    db: Session = Depends(get_db),
    user_payload: Dict[str, Any] = Depends(require_roles(ENFORCEMENT_AND_CITY)),
) -> Dict[str, Any]:
    return _orchestrator.answer_query(
        db=db,
        question=req.question,
        city_code=req.city_code,
        user_id=UUID(user_payload["sub"]),
    )


@router.get("/agents/decisions")
def list_agent_decisions(
    db: Session = Depends(get_db),
    _: Dict[str, Any] = Depends(require_roles(ADMIN_AND_CITY)),
) -> List[Dict[str, Any]]:
    logs = db.query(AgentDecisionLog).order_by(AgentDecisionLog.created_at.desc()).limit(30).all()
    return [
        {
            "id": str(l.id),
            "agent_name": l.agent_name,
            "query_or_trigger": l.query_or_trigger,
            "tools_called": l.tools_called,
            "cited_sources": l.cited_sources,
            "decision_summary": l.decision_summary,
            "latency_ms": l.latency_ms,
            "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]
