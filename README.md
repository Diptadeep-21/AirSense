# AirSense India — Urban Air Quality Intelligence Platform

**AirSense India** moves cities from reactive AQI monitoring to proactive, evidence-based intervention at the source.

## Quick Start (One Command, Offline-Ready Demo Mode)
```bash
docker compose up --build
```
- **Frontend**: http://localhost:3000
- **Backend API & OpenAPI Docs**: http://localhost:8000/docs
- **Demo Credentials** (Citizens need no login at `/citizen`):
  - City Admin: `delhi.admin@airsense.in` / `AirSense@2025`
  - Enforcement Officer: `officer@airsense.in` / `AirSense@2025`
  - System Admin: `admin@airsense.in` / `AirSense@2025`

## Architecture
See [docs/architecture.md](docs/architecture.md), [docs/erd.md](docs/erd.md), [docs/api-contract.md](docs/api-contract.md), and [docs/decisions.md](docs/decisions.md).

## Core Modules
1. **Modular Data Ingestion**: CPCB/OpenAQ, Open-Meteo, NASA FIRMS, Sentinel-5P, OSM Overpass, Traffic Mobility — each with retry, Redis caching, circuit breakers, quality flags, and deterministic **DEMO MODE** (`AIR_DEMO_MODE=true`).
2. **Source Attribution Engine**: Wind-aware upwind receptor + interpretable feature attribution (6 categories + confidence score + "Why" panel).
3. **Hyperlocal Forecasting Engine**: 1 km grid & ward 24/48/72h forecasts (IDW + diurnal/LightGBM residual + Gaussian plume dispersion + 90% intervals + Persistence backtest).
4. **Enforcement Intelligence**: Ranked inspection queue, TSP route optimization, audit-logged workflow, downloadable PDF Evidence Packs.
5. **Citizen Health Advisory**: Multilingual (EN, HI, BN, TA, KN, MR) with Gemini API abstraction + template fallback, Public Kiosk Mode, and SMS/WhatsApp/IVR simulator.
6. **Multi-City Comparison**: 5 cities (Delhi, Mumbai, Kolkata, Bengaluru, Chennai), Difference-in-Differences intervention evaluation, and comparable-city matching.
7. **Ask AirSense**: Multi-agent orchestrator with tool-calling and decision traceability logs.

## Adding a New City (Config-Only)
1. Add the city profile to `CITY_PROFILES` in `backend/app/data/connectors/demo_generator.py` and ward polygons to `CITY_WARDS_CONFIG` in `backend/app/data/seed.py`.
2. Re-run `python -m app.data.seed` (or insert via SQL/API).
