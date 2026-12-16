# AirSense India — Architecture Decision Records (`decisions.md`)

## ADR-001: Database Image & Time-Series Partitioning
- **Decision**: Use `postgis/postgis:16-3.4` with PostgreSQL 16 native declarative range partitioning for `station_readings` and `forecast_results`, rather than requiring a custom TimescaleDB+PostGIS combined build.
- **Justification**: Official `postgis/postgis:16-3.4` images are lightweight, universally available on amd64/arm64, and natively support `GiST` spatial indexes alongside PostgreSQL 16 declarative partitioning.

## ADR-002: Demo Mode First-Class Architecture
- **Decision**: Implement `AIR_DEMO_MODE=true` as a first-class data provider (`demo_generator.py`) behind every connector interface, with automatic circuit-breaker fallback when `AIR_DEMO_MODE=false` and external APIs fail.
- **Justification**: Ensures `docker compose up` works 100% offline with zero API keys while maintaining honest provenance (`data_origin: "synthetic_demo"` vs `"live"` vs `"cached"`).

## ADR-003: Interpretable ML Models (LightGBM + SHAP & IDW + Plume)
- **Decision**: Use LightGBM + SHAP for Source Attribution and IDW spatial interpolation + LightGBM residual + simplified Gaussian-plume wind advection for 1 km grid forecasting, benchmarked against a Persistence baseline.
- **Justification**: Fast training/inference on CPU in Docker, natively interpretable via SHAP feature contributions, and provides calibrated prediction intervals via quantile regression / residual quantiles.

## ADR-004: LLM Provider Abstraction with Guardrailed Fallback
- **Decision**: Abstract Gemini API behind `LLMProvider` (`advisory_i18n.py` and `orchestrator.py`). When `GEMINI_API_KEY` is absent or rate-limited, fall back to deterministic template-based multilingual advisories (6 languages) and deterministic tool-grounded response synthesis for "Ask AirSense".
- **Justification**: Guarantees zero medical-diagnosis hallucinations, strict grounding in CPCB categories/API numbers, and full offline functionality.

## ADR-005: Route Optimization Solver
- **Decision**: Use a deterministic Nearest-Neighbor + 2-opt TSP solver in pure Python/NumPy for inspector route optimization (with optional `ortools` hook).
- **Justification**: Zero heavy C++ binary build issues on Windows/ARM Docker containers while producing optimal/near-optimal routes for typical 5–25 inspection stops per shift in <10 ms.
