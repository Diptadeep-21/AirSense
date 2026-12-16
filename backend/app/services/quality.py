from typing import Any, Dict, List


VALID_RANGES = {
    "pm25": (0.0, 999.0),
    "pm10": (0.0, 1200.0),
    "no2": (0.0, 800.0),
    "so2": (0.0, 1000.0),
    "co": (0.0, 50.0),
    "o3": (0.0, 600.0),
}


def validate_and_clean_reading(reading: Dict[str, Any], prev_pm25: float | None = None) -> Dict[str, Any]:
    """
    Validate sensor reading bounds, detect spikes/flatlines, and assign quality flags.
    """
    cleaned = dict(reading)
    flag = "valid"

    for pollutant, (low, high) in VALID_RANGES.items():
        val = cleaned.get(pollutant)
        if val is None:
            continue
        if val < low or val > high:
            cleaned[pollutant] = None
            flag = "suspect"

    pm25 = cleaned.get("pm25")
    if pm25 is None and prev_pm25 is not None:
        cleaned["pm25"] = prev_pm25
        flag = "interpolated"
    elif pm25 is not None and prev_pm25 is not None:
        if abs(pm25 - prev_pm25) > 220.0:
            flag = "suspect"

    cleaned["quality_flag"] = flag
    return cleaned


def detect_flatline(values: List[float], min_len: int = 5) -> bool:
    """Return True if sensor appears stuck at identical value."""
    if len(values) < min_len:
        return False
    tail = values[-min_len:]
    return max(tail) - min(tail) < 1e-4
