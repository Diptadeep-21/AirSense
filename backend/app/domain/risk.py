from typing import Tuple


def compute_ward_health_risk(
    aqi: int,
    vulnerable_sites_count: int,
    elderly_ratio: float,
    outdoor_worker_ratio: float,
) -> Tuple[float, str]:
    """
    Compute ward-level health risk score (0-100) combining AQI severity
    and population vulnerability proxies.
    """
    aqi_norm = min(1.0, max(0.0, aqi / 450.0))
    vulnerability_factor = (
        0.4 * min(1.0, vulnerable_sites_count / 10.0)
        + 0.3 * min(1.0, elderly_ratio / 0.20)
        + 0.3 * min(1.0, outdoor_worker_ratio / 0.35)
    )
    score = round((0.72 * aqi_norm + 0.28 * vulnerability_factor) * 100.0, 1)
    score = max(0.0, min(100.0, score))

    if score < 30:
        level = "low"
    elif score < 55:
        level = "moderate"
    elif score < 78:
        level = "high"
    else:
        level = "severe"
    return score, level
