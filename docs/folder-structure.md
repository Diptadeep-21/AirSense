# AirSense India — Repository Folder Structure

```text
AeroVariance_Modified/
├── .env.example                    # Environment variable template (no secrets)
├── .github/
│   └── workflows/
│       └── ci.yml                  # Lint, backend pytest + coverage, frontend typecheck & build
├── docker-compose.yml              # One-command startup (postgres+postgis, redis, backend, worker, frontend)
├── README.md                       # Setup, architecture, data sources, model cards, demo script
├── docs/
│   ├── architecture.md             # System architecture & diagrams
│   ├── erd.md                      # Database ERD & indexing strategy
│   ├── api-contract.md             # REST + WebSocket API specification
│   ├── folder-structure.md         # This file
│   ├── decisions.md                # Architecture Decision Records (ADRs)
│   ├── model-cards.md              # Attribution & Forecast model cards
│   ├── demo-walkthrough.md         # 3-minute story script
│   └── pitch-deck-outline.md       # Problem, solution, impact, scalability
├── infra/
│   ├── postgres/init.sql           # PostGIS extension & initial setup
│   └── k8s/                        # Documented Kubernetes deployment manifests/guide
├── backend/
│   ├── Dockerfile
│   ├── pyproject.toml              # Dependencies & pytest config
│   ├── alembic.ini
│   ├── alembic/                    # Database migrations
│   ├── app/
│   │   ├── main.py                 # FastAPI entrypoint, CORS, Prometheus, lifespan
│   │   ├── core/
│   │   │   ├── config.py           # Pydantic Settings (DEMO_MODE, DB, Redis, JWT, Gemini)
│   │   │   ├── security.py         # JWT + password hashing + RBAC dependencies
│   │   │   ├── logging.py          # Structured JSON logging
│   │   │   └── metrics.py          # Prometheus counters/histograms
│   │   ├── api/
│   │   │   ├── v1/
│   │   │   │   ├── router.py
│   │   │   │   ├── auth.py
│   │   │   │   ├── cities.py
│   │   │   │   ├── attribution.py
│   │   │   │   ├── forecast.py
│   │   │   │   ├── enforcement.py
│   │   │   │   ├── citizen.py
│   │   │   │   ├── compare.py
│   │   │   │   ├── assistant.py
│   │   │   │   ├── system.py
│   │   │   │   └── ws.py
│   │   ├── domain/
│   │   │   ├── aqi.py              # Official India CPCB AQI breakpoints & categories
│   │   │   ├── rbac.py             # Role & permission matrix
│   │   │   └── risk.py             # Ward health risk scoring formulas
│   │   ├── data/
│   │   │   ├── db.py               # Async/Sync SQLAlchemy engine & session
│   │   │   ├── models.py           # ORM + GeoAlchemy2 PostGIS models
│   │   │   ├── seed.py             # Idempotent seed script for 5 cities, wards, sources, users
│   │   │   └── connectors/
│   │   │       ├── base.py         # Circuit breaker, retry, caching, schema validation
│   │   │       ├── cpcb_openaq.py
│   │   │       ├── open_meteo.py
│   │   │       ├── nasa_firms.py
│   │   │       ├── sentinel5p.py
│   │   │       ├── osm_overpass.py
│   │   │       ├── traffic.py
│   │   │       └── demo_generator.py
│   │   ├── services/
│   │   │   ├── quality.py          # Sensor-fault detection, gap filling, quality flags
│   │   │   ├── pdf_report.py       # ReportLab PDF evidence pack generator
│   │   │   ├── advisory_i18n.py    # Gemini abstraction + template fallback + 6 languages
│   │   │   └── export.py           # CSV & GeoJSON exporters
│   │   ├── ml/
│   │   │   ├── attribution.py      # Wind-aware receptor features + LightGBM + SHAP
│   │   │   ├── forecasting.py      # IDW + LightGBM residual + plume + intervals
│   │   │   ├── backtest.py         # MAE/RMSE/Skill score vs persistence
│   │   │   └── interventions.py    # Difference-in-Differences & city similarity
│   │   ├── agents/
│   │   │   ├── base.py             # Decision logging wrapper
│   │   │   ├── data_agent.py
│   │   │   ├── attribution_agent.py
│   │   │   ├── forecast_agent.py
│   │   │   ├── enforcement_agent.py
│   │   │   ├── advisory_agent.py
│   │   │   └── orchestrator.py     # "Ask AirSense" tool-calling orchestrator
│   │   └── workers/
│   │       └── celery_app.py       # Scheduled ingestion, forecast, retrain tasks
│   └── tests/
│       ├── unit/
│       └── integration/
└── frontend/
    ├── Dockerfile
    ├── package.json
    ├── next.config.ts
    ├── messages/                   # i18n JSONs: en, hi, bn, ta, kn, mr
    └── src/
        ├── app/
        │   ├── layout.tsx
        │   ├── page.tsx            # Interactive Map & City Intelligence Hub
        │   ├── forecast/           # Model performance & 72h forecast explorer
        │   ├── enforcement/        # Inspector queue, route optimizer, PDF export
        │   ├── citizen/            # Mobile-first public & kiosk view
        │   ├── compare/            # Multi-city comparison & DiD interventions
        │   ├── assistant/          # "Ask AirSense" & agent decision trace
        │   ├── admin/              # Connectors, user RBAC, system health
        │   └── login/              # JWT login for Admin/Officer/City Admin
        ├── components/
        │   ├── map/                # MapLibre GL + deck.gl layers & time slider
        │   ├── charts/             # Recharts wrappers (forecast intervals, attribution, DiD)
        │   ├── ui/                 # Accessible shadcn-style UI primitives
        │   └── layout/             # Navbar, Role badge, Theme toggle, Language switcher
        └── lib/
            ├── api.ts              # Typed API client with JWT refresh
            ├── aqi.ts              # CPCB colors & labels
            └── auth.tsx            # Auth context & RBAC helpers
```
