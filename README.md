<div align="center">

# 🌬️ AirSense India
### AI-Powered Urban Air Quality Intelligence Platform

**Moving Indian Smart Cities from Reactive AQI Monitoring to Proactive, Source-Level Intervention**

[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white)](.github/workflows/ci.yml)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](backend/app/main.py)
[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](frontend/package.json)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL%2016-PostGIS-336791?style=for-the-badge&logo=postgresql&logoColor=white)](backend/app/data/models.py)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald?style=for-the-badge)](LICENSE)

[**Live Web App**](https://airsense-frontend-e90i.onrender.com) · [**Live API & Swagger Docs**](https://airsense-backend-qogj.onrender.com/docs) · [**Architecture**](docs/architecture.md) · [**Model Cards**](docs/model-cards.md) · [**3-Min Demo Script**](docs/demo-walkthrough.md)

</div>

---

## 🎯 Why AirSense India?

India operates **900+ CAAQMS air quality monitoring stations**, yet only **31% of cities** have actionable multi-agency response protocols. Existing dashboards only show *what* the AQI is — they don't tell city administrators **who caused it**, **where it is heading**, **where to send inspectors**, or **how to protect vulnerable citizens**.

**AirSense India** closes that gap with an end-to-end geospatial ML, enforcement, and multilingual public-health platform covering **Delhi, Mumbai, Kolkata, Bengaluru, and Chennai** (config-driven to onboard any new city in minutes).

---

## ✨ Key Capabilities

| Module | What It Delivers | Technical Highlights |
|---|---|---|
| **1. Real-Time & Resilient Data Ingestion** | Live air quality (PM₂.₅, PM₁₀, NO₂, SO₂, CO, O₃), meteorology, boundary-layer height, and thermal anomalies | Open-Meteo AQ/Weather + NASA FIRMS/EONET + CPCB/OpenAQ connectors with **per-source circuit breakers**, exponential-backoff retries, Redis caching, sensor-fault quality flags, and deterministic **Demo Mode fallback** |
| **2. Geospatial Source Attribution** | Per-ward breakdown across 6 categories (*Vehicular, Construction Dust, Industrial, Biomass Burning, Residential, Regional Transport*) | Wind-aware upwind receptor geometry + pollutant diagnostic ratios + SHAP-style plain-language **"Why?"** explainability & confidence scores |
| **3. Hyperlocal 72h Forecasting** | 24h / 48h / 72h PM₂.₅ & CPCB AQI forecasts at **1 km grid** & ward level with **90% prediction intervals** | Inverse Distance Weighting (IDW) + diurnal/LightGBM residual + simplified Gaussian plume dispersion, benchmarked against Persistence (MAE, RMSE, Skill Score) |
| **4. Enforcement Intelligence Agent** | Prioritized inspection queue, optimal field dispatch routes, and audit-ready evidence | Multi-factor ranking (AQI impact, upwind alignment, violation history, school/hospital proximity), **Nearest-Neighbor + 2-opt TSP route optimizer**, workflow state machine with `AuditLog`, and **ReportLab PDF Evidence Packs** |
| **5. Multilingual Citizen Health Advisory** | Public ward-level health risk scores & guidance (**no login required**) | **6 Indian languages** (`EN`, `HI`, `BN`, `TA`, `KN`, `MR`), Gemini API abstraction with strict zero-diagnosis template guardrails, **Public Kiosk Display**, and **SMS / WhatsApp / IVR** payload simulator |
| **6. Multi-City Comparison & DiD** | Cross-city benchmarking & intervention ROI | Difference-in-Differences (DiD) causal-impact evaluation and cosine-similarity **"Find Comparable Cities"** matching |
| **7. Ask AirSense (Multi-Agent)** | Natural-language assistant for administrators (e.g., *"Which 5 wards need action tomorrow and why?"*) | Tool-calling `OrchestratorAgent` grounded strictly in live API telemetry with cited ward numbers and persistent `AgentDecisionLog` traceability |

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    UI["Next.js 15 + TypeScript\nMapLibre GL · Recharts · Tailwind"] -->|REST + WS| API["FastAPI + RBAC\nJWT · Rate Limit · Prometheus"]
    API --> Agents["Multi-Agent Orchestrator\nData · Attribution · Forecast · Enforcement · Advisory"]
    API --> PG["PostgreSQL 16 + PostGIS\nGiST Spatial Indexes · Audit Logs"]
    API --> Redis["Redis 7\nCache · PubSub · Broker"]
    Celery["Celery Workers & Beat\n15m Live Sync · Daily Retrain"] --> PG & Redis
    Agents --> Ext["Live Feeds\nOpen-Meteo AQ/Weather · NASA FIRMS/EONET · Gemini"]
```

For full entity-relationship diagrams, API contracts, and ADRs, see:
- [System Architecture](docs/architecture.md) · [Database ERD](docs/erd.md) · [API Contract](docs/api-contract.md) · [Architecture Decisions](docs/decisions.md)

---

## 🚀 Live Deployment & Demo Credentials

- **Frontend**: https://airsense-frontend-e90i.onrender.com
- **Backend OpenAPI (Swagger)**: https://airsense-backend-qogj.onrender.com/docs

| Role | Email | Password | Access Scope |
|---|---|---|---|
| **Citizen (Public)** | *No login required* | — | [`/citizen`](https://airsense-frontend-e90i.onrender.com/citizen) — Ward AQI, 6-language advisory, Kiosk mode, SMS/IVR simulator |
| **City Administrator** | `delhi.admin@airsense.in` | `AirSense@2025` | Full map, forecasts, multi-city DiD comparison, Ask AirSense |
| **Enforcement Officer** | `officer@airsense.in` | `AirSense@2025` | Prioritized inspection queue, TSP route optimizer, PDF evidence packs |
| **System Admin** | `admin@airsense.in` | `AirSense@2025` | Connector circuit-breaker health, manual syncs, RBAC user management |

> **Note**: Hosted on Render's free tier — if the backend has spun down due to inactivity, the first request may take ~30 seconds to wake up.

---

## 🛠️ Tech Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, MapLibre GL, Recharts, Lucide Icons
- **Backend**: FastAPI, Python 3.11/3.12, Pydantic v2, SQLAlchemy 2.0, GeoAlchemy2, ReportLab, Structlog, Prometheus Client
- **Data & ML**: PostgreSQL 16 + PostGIS (`GiST` spatial indexes), Redis 7, Celery, scikit-learn, LightGBM, SHAP, Shapely, NumPy, Pandas
- **DevOps & Quality**: Docker & Docker Compose, Render Blueprint ([render.yaml](render.yaml)), GitHub Actions CI ([ci.yml](.github/workflows/ci.yml)), Pytest + Coverage, Kubernetes path ([infra/k8s/README.md](infra/k8s/README.md))

---

## 💻 Local Setup (One Command)

### Option 1: Docker Compose (Recommended)
```bash
git clone https://github.com/Diptadeep-21/AirSense.git
cd AirSense
cp .env.example .env
docker compose up --build
```
- **Web App**: `http://localhost:3000`
- **API Docs**: `http://localhost:8000/docs`

### Option 2: Local Development & Tests
```bash
# Backend tests
cd backend
python -m venv .venv
.\.venv\Scripts\activate   # or: source .venv/bin/activate
pip install -e ".[dev]"
pytest -v --cov=app

# Frontend typecheck & build
cd ../frontend
npm install
npm run typecheck
npm run build
```

---

## 🌍 Adding a New City (Config-Only)

1. Add the city's coordinates, baseline meteorology, and source-mix priors to `CITY_PROFILES` in [demo_generator.py](backend/app/data/connectors/demo_generator.py).
2. Add ward definitions to `CITY_WARDS_CONFIG` in [seed.py](backend/app/data/seed.py).
3. Run `python -m app.data.seed` — PostGIS wards, 1 km grid cells, stations, and live Open-Meteo ingestion activate automatically.

---

## ⚖️ Engineering & Modeling Transparency

- Every reading and prediction carries an explicit `data_origin` (`live`, `cached`, or `synthetic_demo`) and `quality_flag`.
- Forecasts always report **90% prediction intervals** and are benchmarked against a Persistence baseline on `/forecast`.
- Citizen advisories never perform medical diagnosis and enforce strict CPCB-grounded templates.

---

<div align="center">
Built with ❤️ for cleaner, data-driven Indian cities.
</div>
