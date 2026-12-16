import math
import time
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from app.agents.base import BaseAgent
from app.data.models import City, EmissionSource, InspectionTask, Station, StationReading, VulnerableSite, Ward
from app.ml.attribution import _upwind_alignment


class EnforcementAgent(BaseAgent):
    """Correlates hotspots, wind direction, vulnerable proximity, and violation history."""

    name = "EnforcementAgent"

    def generate_queue(self, db: Session, city_code: str) -> List[InspectionTask]:
        t0 = time.perf_counter()
        city = db.query(City).filter(City.code == city_code).first()
        if not city:
            return []

        wards = {w.id: w for w in db.query(Ward).filter(Ward.city_id == city.id).all()}
        sources = db.query(EmissionSource).filter(EmissionSource.city_id == city.id).all()
        vuln_sites = db.query(VulnerableSite).filter(VulnerableSite.city_id == city.id).all()
        stations = db.query(Station).filter(Station.city_id == city.id).all()

        # Latest wind & PM2.5 per ward
        ward_meteo: Dict[Any, Dict[str, float]] = {}
        for st in stations:
            latest = (
                db.query(StationReading)
                .filter(StationReading.station_id == st.id)
                .order_by(StationReading.recorded_at.desc())
                .first()
            )
            if latest and st.ward_id:
                ward_meteo[st.ward_id] = {
                    "pm25": float(latest.pm25 or 60.0),
                    "aqi": float(latest.aqi),
                    "wind_dir": float(latest.wind_dir_deg),
                    "wind_speed": float(latest.wind_speed),
                }

        existing_source_ids = {
            t.source_id
            for t in db.query(InspectionTask)
            .filter(InspectionTask.city_id == city.id, InspectionTask.status.in_(["recommended", "assigned", "in_progress"]))
            .all()
        }

        created: List[InspectionTask] = []
        for src in sources:
            if src.id in existing_source_ids:
                continue
            ward = wards.get(src.ward_id)
            if not ward:
                continue
            meteo = ward_meteo.get(ward.id, {"pm25": 90.0, "aqi": 180.0, "wind_dir": 270.0, "wind_speed": 2.5})

            align = _upwind_alignment(src.lat, src.lng, ward.centroid_lat, ward.centroid_lng, meteo["wind_dir"])
            nearby_vuln = sum(
                1 for v in vuln_sites if math.hypot(v.lat - src.lat, v.lng - src.lng) < 0.025
            )
            aqi_norm = min(1.0, meteo["aqi"] / 350.0)
            viol_norm = min(1.0, src.violation_count / 4.0)
            vuln_norm = min(1.0, nearby_vuln / 3.0)

            priority = round((0.35 * aqi_norm + 0.25 * align + 0.22 * viol_norm + 0.18 * vuln_norm) * 100.0, 1)
            est_impact = round(6.0 + 18.0 * align * aqi_norm, 1)
            confidence = round(min(0.95, 0.72 + 0.15 * align + 0.05 * viol_norm), 2)

            reasoning = {
                "summary": f"{src.name} ({src.category}) is {int(align*100)}% upwind of {ward.name} (AQI {int(meteo['aqi'])}) with {src.violation_count} prior violations.",
                "wind_evidence": f"Wind from {meteo['wind_dir']:.0f}° at {meteo['wind_speed']:.1f} m/s aligns plume toward ward center.",
                "vulnerable_proximity": f"{nearby_vuln} hospitals/schools within 2.5 km radius.",
                "violation_history": f"Status: {src.compliance_status}, {src.violation_count} historical violations.",
            }

            task = InspectionTask(
                city_id=city.id,
                ward_id=ward.id,
                source_id=src.id,
                status="recommended",
                priority_score=priority,
                estimated_aqi_impact=est_impact,
                confidence_score=confidence,
                reasoning=reasoning,
            )
            db.add(task)
            created.append(task)

        db.commit()
        if created:
            self.log_decision(
                db=db,
                query_or_trigger=f"generate_queue:{city_code}",
                tools_called={"upwind_correlation": True, "vulnerable_proximity": True},
                cited_sources={"city": city_code, "tasks_created": len(created)},
                decision_summary=f"Generated {len(created)} prioritized inspection tasks for {city.name}.",
                start_ts=t0,
            )
        return created


def optimize_tsp_route(stops: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Nearest-neighbor + 2-opt TSP route optimization for inspector field teams."""
    if len(stops) <= 2:
        for i, s in enumerate(stops):
            s["route_order"] = i + 1
        return stops

    remaining = list(stops)
    route = [remaining.pop(0)]
    while remaining:
        last = route[-1]
        nearest_idx = min(
            range(len(remaining)),
            key=lambda i: math.hypot(remaining[i]["lat"] - last["lat"], remaining[i]["lng"] - last["lng"]),
        )
        route.append(remaining.pop(nearest_idx))

    # 2-opt improvement pass
    improved = True
    while improved:
        improved = False
        for i in range(1, len(route) - 1):
            for j in range(i + 1, len(route)):
                if j - i == 1:
                    continue
                d_before = math.hypot(route[i - 1]["lat"] - route[i]["lat"], route[i - 1]["lng"] - route[i]["lng"]) + (
                    math.hypot(route[j - 1]["lat"] - route[j]["lat"], route[j - 1]["lng"] - route[j]["lng"])
                    if j < len(route)
                    else 0
                )
                d_after = math.hypot(route[i - 1]["lat"] - route[j - 1]["lat"], route[i - 1]["lng"] - route[j - 1]["lng"]) + (
                    math.hypot(route[i]["lat"] - route[j]["lat"], route[i]["lng"] - route[j]["lng"])
                    if j < len(route)
                    else 0
                )
                if d_after < d_before - 1e-6:
                    route[i:j] = reversed(route[i:j])
                    improved = True

    for idx, stop in enumerate(route):
        stop["route_order"] = idx + 1
    return route
