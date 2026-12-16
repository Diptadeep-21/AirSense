import uuid
from datetime import date, datetime, timezone
from typing import Any, Dict, Optional

from geoalchemy2 import Geometry
from sqlalchemy import (
    BigInteger,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.data.db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class City(Base):
    __tablename__ = "cities"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    state: Mapped[str] = mapped_column(String(100), nullable=False)
    center_lat: Mapped[float] = mapped_column(Float, nullable=False)
    center_lng: Mapped[float] = mapped_column(Float, nullable=False)
    config: Mapped[Dict[str, Any]] = mapped_column(JSONB, default=dict)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    wards = relationship("Ward", back_populates="city", cascade="all, delete-orphan")
    stations = relationship("Station", back_populates="city", cascade="all, delete-orphan")


class Ward(Base):
    __tablename__ = "wards"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    city_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("cities.id"), nullable=False)
    ward_code: Mapped[str] = mapped_column(String(32), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    boundary: Mapped[Any] = mapped_column(Geometry("POLYGON", srid=4326), nullable=False)
    centroid_lat: Mapped[float] = mapped_column(Float, nullable=False)
    centroid_lng: Mapped[float] = mapped_column(Float, nullable=False)
    area_km2: Mapped[float] = mapped_column(Float, default=12.0)
    population: Mapped[int] = mapped_column(Integer, default=120000)
    elderly_ratio: Mapped[float] = mapped_column(Float, default=0.11)
    outdoor_worker_ratio: Mapped[float] = mapped_column(Float, default=0.22)

    city = relationship("City", back_populates="wards")

    __table_args__ = (
        Index("idx_wards_city_code", "city_id", "ward_code", unique=True),
    )


class Station(Base):
    __tablename__ = "stations"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    city_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("cities.id"), nullable=False)
    ward_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("wards.id"), nullable=True)
    external_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    source_provider: Mapped[str] = mapped_column(String(32), default="cpcb")
    location: Mapped[Any] = mapped_column(Geometry("POINT", srid=4326), nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lng: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="active")

    city = relationship("City", back_populates="stations")


class StationReading(Base):
    __tablename__ = "station_readings"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    station_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("stations.id"), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    pm25: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pm10: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    no2: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    so2: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    co: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    o3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    aqi: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    aqi_category: Mapped[str] = mapped_column(String(32), nullable=False, default="Moderate")
    wind_speed: Mapped[float] = mapped_column(Float, default=2.5)
    wind_dir_deg: Mapped[float] = mapped_column(Float, default=270.0)
    temp_c: Mapped[float] = mapped_column(Float, default=26.0)
    humidity_pct: Mapped[float] = mapped_column(Float, default=55.0)
    boundary_layer_m: Mapped[float] = mapped_column(Float, default=450.0)
    quality_flag: Mapped[str] = mapped_column(String(24), default="valid")
    data_origin: Mapped[str] = mapped_column(String(32), default="synthetic_demo")

    __table_args__ = (
        Index("idx_readings_station_time", "station_id", "recorded_at"),
    )


class GridCell(Base):
    __tablename__ = "grid_cells"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    city_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("cities.id"), nullable=False)
    ward_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("wards.id"), nullable=True)
    cell_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    geom: Mapped[Any] = mapped_column(Geometry("POLYGON", srid=4326), nullable=False)
    centroid_lat: Mapped[float] = mapped_column(Float, nullable=False)
    centroid_lng: Mapped[float] = mapped_column(Float, nullable=False)


class ForecastResult(Base):
    __tablename__ = "forecast_results"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    city_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("cities.id"), nullable=False)
    ward_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("wards.id"), nullable=True)
    cell_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("grid_cells.id"), nullable=True)
    forecast_run_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    target_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    horizon_hours: Mapped[int] = mapped_column(Integer, nullable=False)
    pm25_pred: Mapped[float] = mapped_column(Float, nullable=False)
    pm25_lower: Mapped[float] = mapped_column(Float, nullable=False)
    pm25_upper: Mapped[float] = mapped_column(Float, nullable=False)
    aqi_pred: Mapped[int] = mapped_column(Integer, nullable=False)
    model_version: Mapped[str] = mapped_column(String(64), default="lgbm-idw-plume-v1")
    data_origin: Mapped[str] = mapped_column(String(32), default="model_forecast")

    __table_args__ = (
        Index("idx_forecast_ward_horizon", "ward_id", "horizon_hours", "target_time"),
    )


class AttributionResult(Base):
    __tablename__ = "attribution_results"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    ward_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("wards.id"), nullable=False)
    computed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    vehicular_pct: Mapped[float] = mapped_column(Float, nullable=False)
    construction_dust_pct: Mapped[float] = mapped_column(Float, nullable=False)
    industrial_pct: Mapped[float] = mapped_column(Float, nullable=False)
    biomass_burning_pct: Mapped[float] = mapped_column(Float, nullable=False)
    residential_pct: Mapped[float] = mapped_column(Float, nullable=False)
    regional_transport_pct: Mapped[float] = mapped_column(Float, nullable=False)
    confidence_score: Mapped[float] = mapped_column(Float, nullable=False)
    top_factors: Mapped[Dict[str, Any]] = mapped_column(JSONB, default=dict)
    data_origin: Mapped[str] = mapped_column(String(32), default="model_attribution")


class EmissionSource(Base):
    __tablename__ = "emission_sources"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    city_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("cities.id"), nullable=False)
    ward_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("wards.id"), nullable=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    category: Mapped[str] = mapped_column(String(48), nullable=False)  # industry, construction, brick_kiln, waste_hotspot
    location: Mapped[Any] = mapped_column(Geometry("POINT", srid=4326), nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lng: Mapped[float] = mapped_column(Float, nullable=False)
    compliance_status: Mapped[str] = mapped_column(String(32), default="warning")
    violation_count: Mapped[int] = mapped_column(Integer, default=0)
    metadata_json: Mapped[Dict[str, Any]] = mapped_column(JSONB, default=dict)


class VulnerableSite(Base):
    __tablename__ = "vulnerable_sites"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    city_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("cities.id"), nullable=False)
    ward_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("wards.id"), nullable=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    site_type: Mapped[str] = mapped_column(String(48), nullable=False)  # hospital, school, elderly_care, transit_hub
    location: Mapped[Any] = mapped_column(Geometry("POINT", srid=4326), nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lng: Mapped[float] = mapped_column(Float, nullable=False)
    capacity_estimate: Mapped[int] = mapped_column(Integer, default=500)


class InspectionTask(Base):
    __tablename__ = "inspection_tasks"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    city_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("cities.id"), nullable=False)
    ward_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("wards.id"), nullable=False)
    source_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("emission_sources.id"), nullable=False)
    assigned_to: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="recommended")
    priority_score: Mapped[float] = mapped_column(Float, nullable=False)
    estimated_aqi_impact: Mapped[float] = mapped_column(Float, default=12.0)
    confidence_score: Mapped[float] = mapped_column(Float, default=0.82)
    reasoning: Mapped[Dict[str, Any]] = mapped_column(JSONB, default=dict)
    route_order: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class HealthAdvisory(Base):
    __tablename__ = "health_advisories"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    ward_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("wards.id"), nullable=False)
    valid_from: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    valid_until: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    risk_score: Mapped[float] = mapped_column(Float, nullable=False)
    risk_level: Mapped[str] = mapped_column(String(24), nullable=False)
    language: Mapped[str] = mapped_column(String(12), default="en")
    advisory_text: Mapped[str] = mapped_column(Text, nullable=False)
    generation_mode: Mapped[str] = mapped_column(String(32), default="template_fallback")
    channel_payloads: Mapped[Dict[str, Any]] = mapped_column(JSONB, default=dict)


class Intervention(Base):
    __tablename__ = "interventions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    city_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("cities.id"), nullable=False)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    estimated_pm25_reduction: Mapped[float] = mapped_column(Float, default=18.5)
    did_effect_pct: Mapped[float] = mapped_column(Float, default=-14.2)
    p_value: Mapped[float] = mapped_column(Float, default=0.012)
    summary: Mapped[str] = mapped_column(Text, nullable=False)


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(150), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False, default="city_admin")
    city_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("cities.id"), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    actor_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    action: Mapped[str] = mapped_column(String(64), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(64), nullable=False)
    entity_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    old_state: Mapped[Dict[str, Any]] = mapped_column(JSONB, default=dict)
    new_state: Mapped[Dict[str, Any]] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class AgentDecisionLog(Base):
    __tablename__ = "agent_decision_logs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    agent_name: Mapped[str] = mapped_column(String(64), nullable=False)
    query_or_trigger: Mapped[str] = mapped_column(Text, nullable=False)
    tools_called: Mapped[Dict[str, Any]] = mapped_column(JSONB, default=dict)
    cited_sources: Mapped[Dict[str, Any]] = mapped_column(JSONB, default=dict)
    decision_summary: Mapped[str] = mapped_column(Text, nullable=False)
    latency_ms: Mapped[float] = mapped_column(Float, default=0.0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
