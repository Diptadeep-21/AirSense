import hashlib
import math
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

import numpy as np

from app.domain.aqi import compute_cpcb_aqi

CITY_PROFILES: Dict[str, Dict[str, Any]] = {
    "delhi": {
        "name": "Delhi",
        "state": "Delhi NCR",
        "center_lat": 28.6139,
        "center_lng": 77.2090,
        "base_pm25": 148.0,
        "base_pm10": 245.0,
        "base_no2": 68.0,
        "base_wind_speed": 2.1,
        "base_wind_dir": 295.0,
        "base_temp": 21.0,
        "base_humidity": 58.0,
        "base_blh": 340.0,
        "climate_zone": "semi_arid_indo_gangetic",
        "density_per_km2": 11320,
        "source_mix": {"vehicular": 0.30, "construction_dust": 0.24, "industrial": 0.16, "biomass_burning": 0.16, "residential": 0.08, "regional_transport": 0.06},
    },
    "mumbai": {
        "name": "Mumbai",
        "state": "Maharashtra",
        "center_lat": 19.0760,
        "center_lng": 72.8777,
        "base_pm25": 68.0,
        "base_pm10": 132.0,
        "base_no2": 46.0,
        "base_wind_speed": 4.4,
        "base_wind_dir": 245.0,
        "base_temp": 29.0,
        "base_humidity": 74.0,
        "base_blh": 620.0,
        "climate_zone": "tropical_coastal",
        "density_per_km2": 20690,
        "source_mix": {"vehicular": 0.32, "construction_dust": 0.28, "industrial": 0.18, "biomass_burning": 0.06, "residential": 0.08, "regional_transport": 0.08},
    },
    "kolkata": {
        "name": "Kolkata",
        "state": "West Bengal",
        "center_lat": 22.5726,
        "center_lng": 88.3639,
        "base_pm25": 96.0,
        "base_pm10": 168.0,
        "base_no2": 54.0,
        "base_wind_speed": 2.6,
        "base_wind_dir": 190.0,
        "base_temp": 27.0,
        "base_humidity": 71.0,
        "base_blh": 410.0,
        "climate_zone": "tropical_wet_delta",
        "density_per_km2": 24250,
        "source_mix": {"vehicular": 0.26, "construction_dust": 0.18, "industrial": 0.22, "biomass_burning": 0.18, "residential": 0.10, "regional_transport": 0.06},
    },
    "bengaluru": {
        "name": "Bengaluru",
        "state": "Karnataka",
        "center_lat": 12.9716,
        "center_lng": 77.5946,
        "base_pm25": 44.0,
        "base_pm10": 86.0,
        "base_no2": 38.0,
        "base_wind_speed": 3.8,
        "base_wind_dir": 260.0,
        "base_temp": 25.0,
        "base_humidity": 62.0,
        "base_blh": 680.0,
        "climate_zone": "tropical_plateau",
        "density_per_km2": 4381,
        "source_mix": {"vehicular": 0.42, "construction_dust": 0.25, "industrial": 0.12, "biomass_burning": 0.06, "residential": 0.09, "regional_transport": 0.06},
    },
    "chennai": {
        "name": "Chennai",
        "state": "Tamil Nadu",
        "center_lat": 13.0827,
        "center_lng": 80.2707,
        "base_pm25": 52.0,
        "base_pm10": 102.0,
        "base_no2": 34.0,
        "base_wind_speed": 4.7,
        "base_wind_dir": 140.0,
        "base_temp": 31.0,
        "base_humidity": 76.0,
        "base_blh": 640.0,
        "climate_zone": "tropical_coastal",
        "density_per_km2": 26553,
        "source_mix": {"vehicular": 0.30, "construction_dust": 0.20, "industrial": 0.26, "biomass_burning": 0.07, "residential": 0.09, "regional_transport": 0.08},
    },
}


def _seeded_rng(key: str) -> np.random.Generator:
    digest = int(hashlib.sha256(key.encode("utf-8")).hexdigest()[:12], 16)
    return np.random.default_rng(digest)


def generate_synthetic_reading(
    city_code: str,
    station_external_id: str,
    ts: datetime,
    station_bias: float = 1.0,
) -> Dict[str, Any]:
    """Generate realistic diurnal + meteorological synthetic reading for a station."""
    profile = CITY_PROFILES.get(city_code, CITY_PROFILES["delhi"])
    hour = ts.hour + ts.minute / 60.0
    rng = _seeded_rng(f"{station_external_id}-{ts.strftime('%Y%m%d%H')}")

    # Diurnal rush-hour & nighttime boundary-layer inversion curve
    morning_peak = math.exp(-((hour - 9.0) ** 2) / 6.5)
    evening_peak = math.exp(-((hour - 20.5) ** 2) / 8.0)
    afternoon_dip = -0.22 * math.exp(-((hour - 14.5) ** 2) / 7.0)
    diurnal_factor = 0.85 + 0.32 * morning_peak + 0.38 * evening_peak + afternoon_dip

    noise = float(rng.normal(1.0, 0.08))
    pm25 = max(8.0, round(profile["base_pm25"] * station_bias * diurnal_factor * noise, 1))
    pm10 = max(pm25 * 1.35, round(profile["base_pm10"] * station_bias * diurnal_factor * float(rng.normal(1.0, 0.07)), 1))
    no2 = max(6.0, round(profile["base_no2"] * station_bias * (0.8 + 0.4 * morning_peak + 0.3 * evening_peak) * float(rng.normal(1.0, 0.09)), 1))
    so2 = max(3.0, round(16.0 * station_bias * float(rng.normal(1.0, 0.12)), 1))
    co = max(0.2, round(1.4 * station_bias * (0.8 + 0.35 * morning_peak + 0.35 * evening_peak) * float(rng.normal(1.0, 0.1)), 2))
    o3 = max(10.0, round(42.0 * (0.7 + 0.55 * math.exp(-((hour - 14.0) ** 2) / 9.0)) * float(rng.normal(1.0, 0.08)), 1))

    wind_speed = max(0.4, round(profile["base_wind_speed"] * (0.8 + 0.35 * math.exp(-((hour - 15.0) ** 2) / 10.0)) * float(rng.normal(1.0, 0.12)), 1))
    wind_dir = round((profile["base_wind_dir"] + float(rng.normal(0, 18))) % 360.0, 1)
    temp_c = round(profile["base_temp"] + 4.5 * math.sin((hour - 9.0) * math.pi / 12.0) + float(rng.normal(0, 0.6)), 1)
    humidity_pct = round(max(20.0, min(96.0, profile["base_humidity"] - 12.0 * math.sin((hour - 9.0) * math.pi / 12.0))), 1)
    blh = round(max(120.0, profile["base_blh"] * (0.55 + 0.85 * math.exp(-((hour - 14.0) ** 2) / 11.0))), 1)

    aqi, category, _ = compute_cpcb_aqi(pm25=pm25, pm10=pm10, no2=no2, so2=so2, co=co, o3=o3)

    return {
        "recorded_at": ts,
        "pm25": pm25,
        "pm10": pm10,
        "no2": no2,
        "so2": so2,
        "co": co,
        "o3": o3,
        "aqi": aqi,
        "aqi_category": category,
        "wind_speed": wind_speed,
        "wind_dir_deg": wind_dir,
        "temp_c": temp_c,
        "humidity_pct": humidity_pct,
        "boundary_layer_m": blh,
        "quality_flag": "valid",
        "data_origin": "synthetic_demo",
    }


def generate_synthetic_thermal_anomalies(city_code: str) -> List[Dict[str, Any]]:
    profile = CITY_PROFILES.get(city_code, CITY_PROFILES["delhi"])
    rng = _seeded_rng(f"firms-{city_code}")
    count = 8 if city_code in ("delhi", "kolkata") else 4
    anomalies = []
    now = datetime.now(timezone.utc)
    for i in range(count):
        lat = profile["center_lat"] + float(rng.uniform(-0.14, 0.14))
        lng = profile["center_lng"] + float(rng.uniform(-0.14, 0.14))
        frp = round(float(rng.uniform(12.0, 68.0)), 1)
        anomalies.append({
            "id": f"firms-{city_code}-{i+1}",
            "lat": round(lat, 5),
            "lng": round(lng, 5),
            "brightness_k": round(float(rng.uniform(318.0, 365.0)), 1),
            "frp_mw": frp,
            "confidence": "high" if frp > 35 else "nominal",
            "detected_at": (now - timedelta(hours=int(rng.integers(1, 10)))).isoformat(),
            "source": "NASA FIRMS (Synthetic Demo)",
            "data_origin": "synthetic_demo",
        })
    return anomalies


def generate_synthetic_traffic_density(city_code: str, ts: datetime) -> Dict[str, Any]:
    hour = ts.hour
    rush = math.exp(-((hour - 9.0) ** 2) / 5.0) + math.exp(-((hour - 19.0) ** 2) / 5.5)
    congestion_index = round(min(1.0, max(0.15, 0.25 + 0.65 * rush)), 2)
    return {
        "city_code": city_code,
        "timestamp": ts.isoformat(),
        "congestion_index": congestion_index,
        "avg_speed_kmh": round(42.0 * (1.0 - 0.55 * congestion_index), 1),
        "data_origin": "synthetic_demo",
    }
