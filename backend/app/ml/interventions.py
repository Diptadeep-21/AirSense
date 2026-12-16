from typing import Any, Dict, List

import numpy as np

from app.data.connectors.demo_generator import CITY_PROFILES


def find_comparable_cities(target_city_code: str) -> List[Dict[str, Any]]:
    """
    Compute cosine similarity across climate/meteorology, population density,
    and 6-category source mix to surface peer cities and transferable lessons.
    """
    target = CITY_PROFILES.get(target_city_code)
    if not target:
        return []

    def _vec(p: Dict[str, Any]) -> np.ndarray:
        sm = p["source_mix"]
        return np.array([
            p["base_wind_speed"] / 5.0,
            p["base_humidity"] / 100.0,
            p["density_per_km2"] / 25000.0,
            sm["vehicular"],
            sm["construction_dust"],
            sm["industrial"],
            sm["biomass_burning"],
        ])

    v_t = _vec(target)
    lessons_map = {
        "delhi": "GRAP Stage-III dust suppression + freight diversion cut peak PM10/PM2.5 by 15.8%.",
        "mumbai": "Sensor-linked construction netting & wheel-wash mandates achieved 18.2% dust reduction.",
        "kolkata": "Peri-urban brick kiln zig-zag retrofits reduced winter biomass plumes by 14.6%.",
        "bengaluru": "Signal sync & bus priority corridors cut junction NO2/PM2.5 by 12.9%.",
        "chennai": "Continuous Emission Monitoring (CEMS) scrubbers cut industrial SO2/PM2.5 by 16.1%.",
    }

    matches = []
    for code, profile in CITY_PROFILES.items():
        if code == target_city_code:
            continue
        v_c = _vec(profile)
        sim = float(np.dot(v_t, v_c) / (np.linalg.norm(v_t) * np.linalg.norm(v_c) + 1e-9))
        matches.append({
            "city_code": code,
            "city_name": profile["name"],
            "similarity_score": round(sim, 3),
            "climate_zone": profile["climate_zone"],
            "dominant_source": max(profile["source_mix"], key=lambda k: profile["source_mix"][k]),
            "lesson_learned": lessons_map.get(code, ""),
        })

    matches.sort(key=lambda x: x["similarity_score"], reverse=True)
    return matches
