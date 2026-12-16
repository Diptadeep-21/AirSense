import io
from datetime import datetime, timezone
from typing import Any, Dict

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


def generate_evidence_pdf(task_data: Dict[str, Any]) -> bytes:
    """Generate a downloadable PDF Evidence Pack for an enforcement inspection task."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, title=f"AirSense Evidence Pack - {task_data.get('source_name')}")
    styles = getSampleStyleSheet()
    elements = []

    elements.append(Paragraph("AirSense India — Enforcement Evidence Pack", styles["Title"]))
    elements.append(Paragraph(f"Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}", styles["Normal"]))
    elements.append(Spacer(1, 12))

    summary_rows = [
        ["Task ID", str(task_data.get("id", ""))],
        ["City / Ward", f"{task_data.get('city_name', '')} / {task_data.get('ward_name', '')}"],
        ["Target Emission Source", f"{task_data.get('source_name', '')} ({task_data.get('source_category', '')})"],
        ["Status", str(task_data.get("status", "")).upper()],
        ["Priority Score", f"{task_data.get('priority_score', 0)} / 100"],
        ["Estimated AQI Impact", f"-{task_data.get('estimated_aqi_impact', 0)} AQI pts if mitigated"],
        ["Confidence Score", f"{int(float(task_data.get('confidence_score', 0.8)) * 100)}%"],
        ["Location (Lat, Lng)", f"{task_data.get('lat', '')}, {task_data.get('lng', '')}"],
    ]
    tbl = Table(summary_rows, colWidths=[160, 320])
    tbl.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F1F5F9")),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
            ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
            ("PADDING", (0, 0), (-1, -1), 6),
        ])
    )
    elements.append(tbl)
    elements.append(Spacer(1, 16))

    elements.append(Paragraph("Intelligence Reasoning & Attribution Evidence", styles["Heading2"]))
    reasoning = task_data.get("reasoning", {})
    elements.append(Paragraph(reasoning.get("summary", "Correlated upwind hotspot with elevated ward PM2.5."), styles["Normal"]))
    elements.append(Spacer(1, 8))
    elements.append(Paragraph(f"• Wind Vector: {reasoning.get('wind_evidence', 'N/A')}", styles["Normal"]))
    elements.append(Paragraph(f"• Vulnerable Proximity: {reasoning.get('vulnerable_proximity', 'N/A')}", styles["Normal"]))
    elements.append(Paragraph(f"• Violation History: {reasoning.get('violation_history', 'N/A')}", styles["Normal"]))
    elements.append(Spacer(1, 14))

    elements.append(Paragraph("Recommended Field Action", styles["Heading2"]))
    elements.append(
        Paragraph(
            "Inspect stack/dust-suppression controls, verify CPCB/SPCB consent conditions, "
            "capture geo-tagged photo evidence, and update task status in AirSense Enforcement Portal.",
            styles["Normal"],
        )
    )

    doc.build(elements)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes
