from typing import Any, Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.agents.enforcement_agent import EnforcementAgent, optimize_tsp_route
from app.core.security import require_roles
from app.data.db import get_db
from app.data.models import AuditLog, City, EmissionSource, InspectionTask, Ward
from app.domain.rbac import ADMIN_AND_CITY, ENFORCEMENT_AND_CITY
from app.services.pdf_report import generate_evidence_pdf

router = APIRouter(tags=["enforcement"])
_agent = EnforcementAgent()

ALLOWED_STATUSES = {"recommended", "assigned", "in_progress", "resolved", "escalated"}


class StatusUpdateRequest(BaseModel):
    status: str
    notes: Optional[str] = None


class RouteOptimizeRequest(BaseModel):
    task_ids: List[UUID]


@router.get("/enforcement/queue")
def get_enforcement_queue(
    city_code: str = "delhi",
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    _: Dict[str, Any] = Depends(require_roles(ENFORCEMENT_AND_CITY)),
) -> List[Dict[str, Any]]:
    city = db.query(City).filter(City.code == city_code).first()
    if not city:
        raise HTTPException(status_code=404, detail="City not found")

    q = db.query(InspectionTask).filter(InspectionTask.city_id == city.id)
    if status:
        q = q.filter(InspectionTask.status == status)
    tasks = q.order_by(InspectionTask.priority_score.desc()).all()

    if not tasks and not status:
        tasks = _agent.generate_queue(db, city_code)
        tasks.sort(key=lambda t: t.priority_score, reverse=True)

    wards = {w.id: w for w in db.query(Ward).filter(Ward.city_id == city.id).all()}
    sources = {s.id: s for s in db.query(EmissionSource).filter(EmissionSource.city_id == city.id).all()}

    out = []
    for t in tasks:
        w = wards.get(t.ward_id)
        s = sources.get(t.source_id)
        out.append({
            "id": str(t.id),
            "city_code": city.code,
            "ward_id": str(t.ward_id),
            "ward_name": w.name if w else "",
            "source_id": str(t.source_id),
            "source_name": s.name if s else "",
            "source_category": s.category if s else "",
            "lat": s.lat if s else city.center_lat,
            "lng": s.lng if s else city.center_lng,
            "status": t.status,
            "priority_score": t.priority_score,
            "estimated_aqi_impact": t.estimated_aqi_impact,
            "confidence_score": t.confidence_score,
            "reasoning": t.reasoning,
            "route_order": t.route_order,
            "created_at": t.created_at.isoformat(),
            "updated_at": t.updated_at.isoformat(),
        })
    return out


@router.post("/enforcement/queue/generate")
def generate_queue(
    city_code: str = "delhi",
    db: Session = Depends(get_db),
    _: Dict[str, Any] = Depends(require_roles(ENFORCEMENT_AND_CITY)),
) -> Dict[str, Any]:
    created = _agent.generate_queue(db, city_code)
    return {"city_code": city_code, "created_count": len(created)}


@router.post("/enforcement/routes/optimize")
def optimize_routes(
    req: RouteOptimizeRequest,
    db: Session = Depends(get_db),
    _: Dict[str, Any] = Depends(require_roles(ENFORCEMENT_AND_CITY)),
) -> List[Dict[str, Any]]:
    tasks = db.query(InspectionTask).filter(InspectionTask.id.in_(req.task_ids)).all()
    sources = {s.id: s for s in db.query(EmissionSource).all()}
    stops = []
    for t in tasks:
        s = sources.get(t.source_id)
        stops.append({
            "task_id": str(t.id),
            "source_name": s.name if s else "Unknown",
            "lat": s.lat if s else 28.6,
            "lng": s.lng if s else 77.2,
            "priority_score": t.priority_score,
        })
    ordered = optimize_tsp_route(stops)
    order_map = {item["task_id"]: item["route_order"] for item in ordered}
    for t in tasks:
        t.route_order = order_map.get(str(t.id))
    db.commit()
    return ordered


@router.patch("/enforcement/tasks/{task_id}/status")
def update_task_status(
    task_id: UUID,
    req: StatusUpdateRequest,
    db: Session = Depends(get_db),
    user_payload: Dict[str, Any] = Depends(require_roles(ENFORCEMENT_AND_CITY)),
) -> Dict[str, Any]:
    if req.status not in ALLOWED_STATUSES:
        raise HTTPException(status_code=400, detail=f"Invalid status. Allowed: {sorted(ALLOWED_STATUSES)}")
    task = db.query(InspectionTask).filter(InspectionTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Inspection task not found")

    old_status = task.status
    task.status = req.status
    audit = AuditLog(
        actor_id=UUID(user_payload["sub"]),
        action="enforcement_status_change",
        entity_type="inspection_task",
        entity_id=task.id,
        old_state={"status": old_status},
        new_state={"status": req.status, "notes": req.notes},
    )
    db.add(audit)
    db.commit()
    return {"id": str(task.id), "old_status": old_status, "new_status": task.status}


@router.get("/enforcement/tasks/{task_id}/evidence.pdf")
def download_evidence_pdf(
    task_id: UUID,
    db: Session = Depends(get_db),
    _: Dict[str, Any] = Depends(require_roles(ENFORCEMENT_AND_CITY)),
) -> Response:
    task = db.query(InspectionTask).filter(InspectionTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    city = db.query(City).filter(City.id == task.city_id).first()
    ward = db.query(Ward).filter(Ward.id == task.ward_id).first()
    src = db.query(EmissionSource).filter(EmissionSource.id == task.source_id).first()

    pdf_bytes = generate_evidence_pdf({
        "id": str(task.id),
        "city_name": city.name if city else "",
        "ward_name": ward.name if ward else "",
        "source_name": src.name if src else "",
        "source_category": src.category if src else "",
        "status": task.status,
        "priority_score": task.priority_score,
        "estimated_aqi_impact": task.estimated_aqi_impact,
        "confidence_score": task.confidence_score,
        "lat": src.lat if src else 0.0,
        "lng": src.lng if src else 0.0,
        "reasoning": task.reasoning,
    })
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=evidence_{task_id}.pdf"},
    )


@router.get("/enforcement/audit-logs")
def list_audit_logs(
    db: Session = Depends(get_db),
    _: Dict[str, Any] = Depends(require_roles(ADMIN_AND_CITY)),
) -> List[Dict[str, Any]]:
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(50).all()
    return [
        {
            "id": str(l.id),
            "actor_id": str(l.actor_id) if l.actor_id else None,
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": str(l.entity_id),
            "old_state": l.old_state,
            "new_state": l.new_state,
            "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]
