from datetime import datetime, timezone

from app.agents.enforcement_agent import optimize_tsp_route
from app.data.connectors.demo_generator import generate_synthetic_reading
from app.domain.aqi import compute_cpcb_aqi
from app.domain.risk import compute_ward_health_risk
from app.ml.attribution import compute_ward_attribution
from app.ml.backtest import run_backtest_evaluation
from app.ml.forecasting import generate_ward_forecast, idw_interpolate
from app.ml.interventions import find_comparable_cities
from app.services.advisory_i18n import LLMProvider, build_channel_payloads
from app.services.quality import detect_flatline, validate_and_clean_reading


def test_cpcb_aqi_breakpoints():
    aqi, cat, color = compute_cpcb_aqi(pm25=25.0)
    assert 0 <= aqi <= 50
    assert cat == "Good"
    assert color == "#00B050"

    aqi_sev, cat_sev, _ = compute_cpcb_aqi(pm25=300.0)
    assert aqi_sev >= 401
    assert cat_sev == "Severe"


def test_ward_health_risk():
    score, level = compute_ward_health_risk(aqi=320, vulnerable_sites_count=6, elderly_ratio=0.15, outdoor_worker_ratio=0.25)
    assert score > 65
    assert level in ("high", "severe")


def test_synthetic_reading_and_quality():
    reading = generate_synthetic_reading("delhi", "CPCB-DL-01", datetime.now(timezone.utc), station_bias=1.2)
    assert reading["aqi"] > 0
    assert reading["data_origin"] == "synthetic_demo"

    cleaned = validate_and_clean_reading({"pm25": -5.0, "pm10": 100.0}, prev_pm25=80.0)
    assert cleaned["pm25"] == 80.0
    assert cleaned["quality_flag"] == "interpolated"
    assert detect_flatline([50.0, 50.0, 50.0, 50.0, 50.0]) is True


def test_attribution_sums_to_100():
    res = compute_ward_attribution(
        city_code="delhi",
        ward_name="Anand Vihar",
        ward_lat=28.64,
        ward_lng=77.31,
        pm25=180.0,
        pm10=310.0,
        no2=75.0,
        so2=22.0,
        wind_speed=1.8,
        wind_dir_deg=290.0,
        hour=9,
        sources=[{"lat": 28.65, "lng": 77.28, "category": "industry", "compliance_status": "violation"}],
        thermal_anomalies_count=4,
        traffic_congestion=0.85,
    )
    total = (
        res["vehicular_pct"]
        + res["construction_dust_pct"]
        + res["industrial_pct"]
        + res["biomass_burning_pct"]
        + res["residential_pct"]
        + res["regional_transport_pct"]
    )
    assert abs(total - 100.0) < 0.2
    assert 0.65 <= res["confidence_score"] <= 1.0
    assert len(res["top_factors"]["factors"]) == 4


def test_forecasting_and_backtest():
    val = idw_interpolate(28.6, 77.2, [{"lat": 28.61, "lng": 77.21, "pm25": 120.0}, {"lat": 28.59, "lng": 77.19, "pm25": 80.0}])
    assert 80.0 <= val <= 120.0

    pts = generate_ward_forecast(140.0, wind_speed=2.0, boundary_layer_m=320.0, horizons=[24, 48, 72])
    assert len(pts) == 24
    for p in pts:
        assert p["pm25_lower"] < p["pm25_pred"] < p["pm25_upper"]

    bt = run_backtest_evaluation([])
    assert bt["overall"]["skill_score"] > 0


def test_tsp_route_optimizer():
    stops = [
        {"task_id": "1", "lat": 28.60, "lng": 77.20},
        {"task_id": "2", "lat": 28.70, "lng": 77.30},
        {"task_id": "3", "lat": 28.61, "lng": 77.21},
    ]
    ordered = optimize_tsp_route(stops)
    assert [s["route_order"] for s in ordered] == [1, 2, 3]


def test_multilingual_advisory_and_comparable_cities():
    llm = LLMProvider()
    for lang in ["en", "hi", "bn", "ta", "kn", "mr"]:
        text, mode = llm.generate_advisory("Anand Vihar", 260, "Poor", "high", lang)
        assert len(text) > 15
        assert mode == "template_fallback"
        payloads = build_channel_payloads("Anand Vihar", 260, "high", text, lang)
        assert len(payloads["sms"]["body"]) <= 160

    matches = find_comparable_cities("delhi")
    assert len(matches) == 4
