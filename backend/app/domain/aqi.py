from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple


@dataclass(frozen=True)
class AQICategory:
    name: str
    min_aqi: int
    max_aqi: int
    color: str
    health_impact: str


CPCB_CATEGORIES: List[AQICategory] = [
    AQICategory("Good", 0, 50, "#00B050", "Minimal impact"),
    AQICategory("Satisfactory", 51, 100, "#92D050", "Minor breathing discomfort to sensitive people"),
    AQICategory("Moderate", 101, 200, "#FFFF00", "Breathing discomfort to people with lung/heart disease"),
    AQICategory("Poor", 201, 300, "#FF9900", "Breathing discomfort on prolonged exposure"),
    AQICategory("Very Poor", 301, 400, "#FF0000", "Respiratory illness on prolonged exposure"),
    AQICategory("Severe", 401, 500, "#990000", "Affects healthy people and seriously impacts those with existing diseases"),
]

# Official India CPCB NAQI sub-index breakpoints: (c_low, c_high, i_low, i_high)
BREAKPOINTS: Dict[str, List[Tuple[float, float, int, int]]] = {
    "pm25": [
        (0, 30, 0, 50),
        (30, 60, 51, 100),
        (60, 90, 101, 200),
        (90, 120, 201, 300),
        (120, 250, 301, 400),
        (250, 500, 401, 500),
    ],
    "pm10": [
        (0, 50, 0, 50),
        (50, 100, 51, 100),
        (100, 250, 101, 200),
        (250, 350, 201, 300),
        (350, 430, 301, 400),
        (430, 600, 401, 500),
    ],
    "no2": [
        (0, 40, 0, 50),
        (40, 80, 51, 100),
        (80, 180, 101, 200),
        (180, 280, 201, 300),
        (280, 400, 301, 400),
        (400, 800, 401, 500),
    ],
    "so2": [
        (0, 40, 0, 50),
        (40, 80, 51, 100),
        (80, 380, 101, 200),
        (380, 800, 201, 300),
        (800, 1600, 301, 400),
        (1600, 2400, 401, 500),
    ],
    "co": [  # mg/m3
        (0.0, 1.0, 0, 50),
        (1.0, 2.0, 51, 100),
        (2.0, 10.0, 101, 200),
        (10.0, 17.0, 201, 300),
        (17.0, 34.0, 301, 400),
        (34.0, 50.0, 401, 500),
    ],
    "o3": [
        (0, 50, 0, 50),
        (50, 100, 51, 100),
        (100, 168, 101, 200),
        (168, 208, 201, 300),
        (208, 748, 301, 400),
        (748, 1000, 401, 500),
    ],
}


def compute_sub_index(pollutant: str, concentration: Optional[float]) -> Optional[int]:
    """Calculate CPCB sub-index for a single pollutant."""
    if concentration is None or concentration < 0:
        return None
    table = BREAKPOINTS.get(pollutant)
    if not table:
        return None
    for c_low, c_high, i_low, i_high in table:
        if c_low <= concentration <= c_high:
            val = ((i_high - i_low) / (c_high - c_low)) * (concentration - c_low) + i_low
            return int(round(val))
    return 500


def compute_cpcb_aqi(
    pm25: Optional[float] = None,
    pm10: Optional[float] = None,
    no2: Optional[float] = None,
    so2: Optional[float] = None,
    co: Optional[float] = None,
    o3: Optional[float] = None,
) -> Tuple[int, str, str]:
    """Return (aqi, category_name, hex_color) using max sub-index per CPCB rules."""
    sub_indices = [
        compute_sub_index("pm25", pm25),
        compute_sub_index("pm10", pm10),
        compute_sub_index("no2", no2),
        compute_sub_index("so2", so2),
        compute_sub_index("co", co),
        compute_sub_index("o3", o3),
    ]
    valid = [s for s in sub_indices if s is not None]
    aqi = max(valid) if valid else 0
    aqi = max(0, min(500, aqi))
    cat = get_aqi_category(aqi)
    return aqi, cat.name, cat.color


def get_aqi_category(aqi: int) -> AQICategory:
    for cat in CPCB_CATEGORIES:
        if cat.min_aqi <= aqi <= cat.max_aqi:
            return cat
    return CPCB_CATEGORIES[-1]
