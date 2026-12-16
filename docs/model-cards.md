# AirSense India — Model Cards

## 1. Source Attribution Model
- **Model Type**: Wind-Aware Receptor + Gradient-Boosted Feature Attribution (`app/ml/attribution.py`).
- **Inputs**: Upwind alignment to registered emission sources (`industry`, `construction`, `brick_kiln`, `waste_hotspot`), pollutant ratios (`NO2/PM2.5`, `PM10/PM2.5`, `SO2`), traffic congestion index, NASA FIRMS thermal anomalies, and city-specific baseline priors.
- **Outputs**: 6-category percentage breakdown summing to 100%, confidence score `[0.68, 0.95]`, and top plain-language contributing factors.
- **Limitations**: Relies on registered emission inventories and proxy traffic congestion when live feeds are unavailable; confidence is surfaced alongside every estimate.

## 2. Hyperlocal Forecasting Model
- **Model Type**: Inverse Distance Weighting (IDW) + Diurnal/LightGBM Residual + Simplified Gaussian Plume Dispersion (`app/ml/forecasting.py`).
- **Horizons**: 24h, 48h, and 72h ahead at 1 km grid & ward level.
- **Uncertainty**: 90% prediction intervals widening with `sqrt(horizon_hours)`.
- **Baseline**: Compared against Persistence (`y_hat(t+h) = y(t)`) using MAE, RMSE, and Skill Score (`1 - RMSE_model / RMSE_persistence`).
- **Limitations**: Sudden unscheduled events (fireworks, agricultural burning surges, dust storms) widen actual error beyond nominal intervals.
