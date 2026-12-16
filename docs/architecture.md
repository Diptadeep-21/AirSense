# AirSense India — System Architecture

## 1. Overview
**AirSense India** is an AI-powered Urban Air Quality Intelligence platform designed for smart-city administrators, enforcement officers, and citizens. It moves cities from reactive monitoring to proactive, evidence-based intervention at the source.

### Core Capabilities
1. **Geospatial Source Attribution**: Real-time per-ward/zone breakdown of pollution sources (vehicular, construction/road dust, industrial, biomass/waste burning, residential, regional transport) with confidence scores and plain-language explanations.
2. **Hyperlocal Forecasting**: 24/48/72-hour AQI & PM2.5 forecasts at ~1 km grid and ward level, with prediction intervals, wind dispersion adjustment, and model performance tracking.
3. **Enforcement Intelligence**: Ranked inspection queue correlating hotspots, wind direction, emission sources, and vulnerable populations, complete with route optimization, PDF evidence packs, and audit-logged workflows.
4. **Citizen Health Advisories**: Multilingual (EN, HI, BN, TA, KN, MR) ward-level risk scores and guardrail-enforced advisories via Web/PWA, Public Kiosk Display, and Mock IVR/SMS/WhatsApp simulator.
5. **Multi-City Comparative Dashboard**: Config-driven support for 5+ Indian cities (Delhi, Mumbai, Kolkata, Bengaluru, Chennai) with causal-impact / difference-in-differences intervention evaluation and comparable-city matching.
6. **Multi-Agent Orchestration & "Ask AirSense"**: Separable Data, Attribution, Forecast, Enforcement, and Advisory agents coordinated by an Orchestrator, powering a grounded natural-language assistant with tool-calling and full decision traceability.

---

## 2. High-Level Architecture Diagram

```mermaid
flowchart TB
    subgraph Clients["Clients (Next.js 15 App Router + TypeScript)"]
        UI_Admin["City Administrator & Analyst UI\n(MapLibre + deck.gl, Recharts, Ask AirSense)"]
        UI_Enf["Enforcement Officer UI\n(Inspection Queue, Route Map, PDF Export)"]
        UI_Cit["Citizen Public & Kiosk UI\n(Mobile-first PWA, Multilingual, No Login)"]
    end

    subgraph Edge["API Gateway / Edge"]
        API["FastAPI Backend (Python 3.11/3.12)\nREST OpenAPI + WebSocket/SSE + RBAC + Rate Limit"]
    end

    subgraph Agents["Multi-Agent & Intelligence Layer"]
        Orch["Orchestrator Agent"]
        A_Data["Data Agent"]
        A_Attr["Attribution Agent\n(LightGBM + SHAP / Receptor)"]
        A_Fcst["Forecast Agent\n(IDW + LightGBM Residual + Plume)"]
        A_Enf["Enforcement Agent\n(Ranking + TSP Route + PDF)"]
        A_Adv["Advisory Agent\n(Risk Score + Gemini/Template + i18n)"]
    end

    subgraph Workers["Async Workers & Cache"]
        Redis["Redis\n(Cache, Rate Limit, PubSub, Broker)"]
        Celery["Celery Workers & Beat\n(Ingestion, Retraining, Forecasts, Reports)"]
    end

    subgraph Storage["Data & Model Storage"]
        PG["PostgreSQL 16 + PostGIS\n(Spatial GiST, Partitioned Time-Series, Audit Logs)"]
        MLflow["MLflow / Local Artifact Store\n(Models, Metrics, Evidence PDFs)"]
    end

    subgraph External["External Sources & Demo Mode"]
        Ext_Air["CPCB / OpenAQ"]
        Ext_Met["Open-Meteo"]
        Ext_Sat["NASA FIRMS / Sentinel-5P"]
        Ext_Geo["OSM Overpass / Ward GeoJSON"]
        Ext_LLM["Gemini API (Abstracted)"]
        Demo["DEMO MODE Generator\n(Realistic Synthetic Data + Offline Fallback)"]
    end

    Clients -->|HTTPS / WSS| API
    API --> Orch
    API --> Redis
    API --> PG
    Orch --> A_Data & A_Attr & A_Fcst & A_Enf & A_Adv
    Celery --> A_Data & A_Attr & A_Fcst & A_Enf & A_Adv
    Celery --> PG & MLflow & Redis
    A_Data --> Ext_Air & Ext_Met & Ext_Sat & Ext_Geo & Demo
    A_Adv --> Ext_LLM
```

---

## 3. Architectural Layers (Backend)
The backend follows Clean Architecture with strict dependency boundaries:
- `app/api/`: FastAPI routers, Pydantic request/response schemas, RBAC dependencies, WebSocket/SSE endpoints, Prometheus metrics (`/metrics`), health/readiness probes (`/health`, `/ready`).
- `app/services/`: Application use-cases, orchestration glue, PDF generation, export (CSV/GeoJSON/PDF), notification/IVR simulators.
- `app/domain/`: Pure domain models, CPCB AQI calculation rules, health risk scoring formulas, RBAC policy definitions, audit log invariants.
- `app/data/`: SQLAlchemy 2.0 ORM models, PostGIS spatial queries, repositories, and modular ingestion connectors (`cpcb_openaq`, `open_meteo`, `nasa_firms`, `sentinel5p`, `osm_overpass`, `traffic`, `demo_generator`) with circuit breakers, retry with exponential backoff, Redis caching, and Pydantic schema validation.
- `app/ml/`: Feature engineering, Source Attribution Engine (wind-aware upwind receptor features + LightGBM + SHAP), Hyperlocal Forecasting Engine (IDW spatial interpolation + LightGBM residual + Gaussian plume advection adjustment + conformal prediction intervals), Backtesting & MLflow tracking, Intervention causal-impact (DiD).
- `app/agents/`: Separable agent classes (`DataAgent`, `AttributionAgent`, `ForecastAgent`, `EnforcementAgent`, `AdvisoryAgent`, `OrchestratorAgent`), tool-calling registry for "Ask AirSense", and `agent_decision_logs` persistence.

---

## 4. Demo Mode & Resilience Design
- **DEMO_MODE (`AIR_DEMO_MODE=true`)**: Every ingestion connector has a deterministic, realistic synthetic generator seeded by city profile (diurnal rush-hour traffic peaks, boundary-layer nighttime inversions, seasonal crop/biomass burning patterns, coastal sea-breeze dispersion for Mumbai/Chennai).
- **Graceful Degradation**: Each external connector wraps calls in a per-source **Circuit Breaker** (closed → open → half-open). If an external API fails or times out, the system automatically falls back to cached data or synthetic demo data and tags every record with `data_origin: "live" | "cached" | "synthetic_demo"` so the UI always displays accurate provenance and freshness.
- **Data Quality Pipeline**: Incoming readings undergo range validation, spike/flatline sensor-fault detection, quality flagging (`valid`, `suspect`, `interpolated`, `missing`), and temporal gap-filling before entering ML pipelines.

---

## 5. Scalability & Kubernetes Path
1. **Stateless API**: All session/JWT state, rate limits, and WebSocket pub/sub live in Redis; API pods scale horizontally behind an Ingress/ALB.
2. **Worker Separation**: Heavy ML training, grid interpolation, and PDF rendering run in dedicated Celery worker pools (`ingestion`, `ml`, `reports`).
3. **Database Partitioning & Spatial Indexing**: Time-series tables (`station_readings`, `grid_forecasts`) are range-partitioned by month/week; all geometries use PostGIS `GiST` indexes; pre-computed 1 km grid tiles are cached in Redis.
4. **Kubernetes Deployment Path**: Dockerfiles for `backend`, `worker`, and `frontend` map 1:1 to K8s `Deployment`s, `CronJob`s (or Celery Beat), `HorizontalPodAutoscaler` (CPU/queue depth), and managed Cloud SQL (PostgreSQL+PostGIS) + Memorystore (Redis).
