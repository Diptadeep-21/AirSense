import csv
import io
from typing import Any, Dict, List


def stations_to_csv(rows: List[Dict[str, Any]]) -> str:
    if not rows:
        return "station_name,aqi,aqi_category,pm25,pm10,no2,data_origin\n"
    output = io.StringIO()
    fieldnames = ["station_name", "ward_name", "aqi", "aqi_category", "pm25", "pm10", "no2", "so2", "co", "o3", "wind_speed", "wind_dir_deg", "quality_flag", "data_origin", "recorded_at"]
    writer = csv.DictWriter(output, fieldnames=fieldnames, extrasaction="ignore")
    writer.writeheader()
    for row in rows:
        writer.writerow(row)
    return output.getvalue()
