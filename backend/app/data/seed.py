from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List

from geoalchemy2.elements import WKTElement
from sqlalchemy import text

from app.core.logging import configure_logging, get_logger
from app.core.security import hash_password
from app.data.connectors.demo_generator import CITY_PROFILES, generate_synthetic_reading
from app.data.db import Base, SessionLocal, engine
from app.data.models import (
    City,
    EmissionSource,
    GridCell,
    Intervention,
    Station,
    StationReading,
    User,
    VulnerableSite,
    Ward,
)
from app.domain.rbac import Role

logger = get_logger("seed")

CITY_WARDS_CONFIG: Dict[str, List[Dict[str, Any]]] = {
    "delhi": [
        {"code": "DL-01", "name": "Anand Vihar", "dlat": 0.03, "dlng": 0.08, "bias": 1.32, "pop": 185000},
        {"code": "DL-02", "name": "Rohini Sector 16", "dlat": 0.08, "dlng": -0.07, "bias": 1.15, "pop": 210000},
        {"code": "DL-03", "name": "Punjabi Bagh", "dlat": 0.04, "dlng": -0.06, "bias": 1.12, "pop": 162000},
        {"code": "DL-04", "name": "Okhla Industrial", "dlat": -0.06, "dlng": 0.06, "bias": 1.24, "pop": 175000},
        {"code": "DL-05", "name": "RK Puram", "dlat": -0.04, "dlng": -0.03, "bias": 0.94, "pop": 140000},
        {"code": "DL-06", "name": "Dwarka Sector 8", "dlat": -0.05, "dlng": -0.11, "bias": 1.02, "pop": 195000},
    ],
    "mumbai": [
        {"code": "MH-01", "name": "Bandra Kurla Complex", "dlat": 0.01, "dlng": -0.01, "bias": 1.12, "pop": 150000},
        {"code": "MH-02", "name": "Chembur", "dlat": -0.01, "dlng": 0.03, "bias": 1.25, "pop": 190000},
        {"code": "MH-03", "name": "Andheri East", "dlat": 0.04, "dlng": -0.01, "bias": 1.10, "pop": 230000},
        {"code": "MH-04", "name": "Worli Sea Face", "dlat": -0.05, "dlng": -0.05, "bias": 0.86, "pop": 135000},
        {"code": "MH-05", "name": "Powai", "dlat": 0.05, "dlng": 0.03, "bias": 0.92, "pop": 165000},
        {"code": "MH-06", "name": "Colaba", "dlat": -0.10, "dlng": -0.05, "bias": 0.78, "pop": 110000},
    ],
    "kolkata": [
        {"code": "WB-01", "name": "Ballygunge", "dlat": -0.04, "dlng": 0.01, "bias": 0.96, "pop": 160000},
        {"code": "WB-02", "name": "Rabindra Bharati", "dlat": 0.05, "dlng": 0.01, "bias": 1.18, "pop": 180000},
        {"code": "WB-03", "name": "Victoria Memorial", "dlat": -0.02, "dlng": -0.02, "bias": 0.90, "pop": 125000},
        {"code": "WB-04", "name": "Salt Lake Sector V", "dlat": 0.01, "dlng": 0.06, "bias": 1.05, "pop": 170000},
        {"code": "WB-05", "name": "Howrah Ghusuri", "dlat": 0.04, "dlng": -0.04, "bias": 1.28, "pop": 205000},
        {"code": "WB-06", "name": "Jadavpur", "dlat": -0.07, "dlng": 0.01, "bias": 0.94, "pop": 155000},
    ],
    "bengaluru": [
        {"code": "KA-01", "name": "Silk Board", "dlat": -0.05, "dlng": 0.03, "bias": 1.24, "pop": 190000},
        {"code": "KA-02", "name": "Peenya Industrial", "dlat": 0.06, "dlng": -0.07, "bias": 1.28, "pop": 175000},
        {"code": "KA-03", "name": "Indiranagar", "dlat": 0.01, "dlng": 0.04, "bias": 0.95, "pop": 145000},
        {"code": "KA-04", "name": "Jayanagar", "dlat": -0.04, "dlng": -0.01, "bias": 0.88, "pop": 155000},
        {"code": "KA-05", "name": "Whitefield", "dlat": 0.01, "dlng": 0.12, "bias": 1.08, "pop": 210000},
        {"code": "KA-06", "name": "Hebbal", "dlat": 0.07, "dlng": 0.00, "bias": 1.02, "pop": 160000},
    ],
    "chennai": [
        {"code": "TN-01", "name": "Manali Industrial", "dlat": 0.09, "dlng": 0.01, "bias": 1.30, "pop": 165000},
        {"code": "TN-02", "name": "Velachery", "dlat": -0.09, "dlng": -0.04, "bias": 1.04, "pop": 185000},
        {"code": "TN-03", "name": "Alandur", "dlat": -0.07, "dlng": -0.06, "bias": 1.08, "pop": 150000},
        {"code": "TN-04", "name": "Royapuram", "dlat": 0.03, "dlng": 0.02, "bias": 1.02, "pop": 140000},
        {"code": "TN-05", "name": "Adyar", "dlat": -0.07, "dlng": -0.01, "bias": 0.84, "pop": 130000},
        {"code": "TN-06", "name": "Ambattur", "dlat": 0.03, "dlng": -0.10, "bias": 1.15, "pop": 195000},
    ],
}

INTERVENTIONS_SEED: Dict[str, List[Dict[str, Any]]] = {
    "delhi": [
        {
            "title": "GRAP Stage-III Construction Halt & Dust Suppression",
            "category": "dust_control",
            "start_date": date(2025, 11, 15),
            "end_date": date(2025, 12, 10),
            "estimated_pm25_reduction": 22.4,
            "did_effect_pct": -15.8,
            "p_value": 0.004,
            "summary": "Mechanized sweeping + anti-smog guns across Anand Vihar and Okhla reduced coarse PM10/PM2.5 spikes by 15.8% vs non-treated NCR control wards.",
        },
        {
            "title": "EV Bus Corridor & Freight Entry Restriction",
            "category": "traffic_restriction",
            "start_date": date(2025, 10, 1),
            "end_date": None,
            "estimated_pm25_reduction": 14.2,
            "did_effect_pct": -11.4,
            "p_value": 0.018,
            "summary": "Peak-hour heavy diesel truck diversion combined with 400 electric buses lowered corridor NO2 by 19% and PM2.5 by 11.4%.",
        },
    ],
    "mumbai": [
        {
            "title": "Coastal Construction Netting & Wheel-Wash Mandate",
            "category": "dust_control",
            "start_date": date(2025, 11, 1),
            "end_date": None,
            "estimated_pm25_reduction": 16.5,
            "did_effect_pct": -18.2,
            "p_value": 0.006,
            "summary": "Mandatory sensor-linked dust barriers at Bandra-Kurla & Chembur metro sites delivered an 18.2% DiD reduction in PM10/PM2.5.",
        },
    ],
    "kolkata": [
        {
            "title": "Peri-Urban Brick Kiln Zig-Zag Retrofit Drive",
            "category": "industry_shutdown",
            "start_date": date(2025, 10, 20),
            "end_date": None,
            "estimated_pm25_reduction": 19.0,
            "did_effect_pct": -14.6,
            "p_value": 0.011,
            "summary": "Transitioning 85% of Howrah-belt kilns to induced-draft zig-zag technology cut winter biomass/coal particulate plumes.",
        },
    ],
    "bengaluru": [
        {
            "title": "Outer Ring Road Bus Priority Lane & Signal Sync",
            "category": "traffic_restriction",
            "start_date": date(2025, 9, 15),
            "end_date": None,
            "estimated_pm25_reduction": 9.8,
            "did_effect_pct": -12.9,
            "p_value": 0.014,
            "summary": "Reduced idling at Silk Board and Whitefield junctions lowered morning NO2/PM2.5 peaks by 12.9%.",
        },
    ],
    "chennai": [
        {
            "title": "Manali Petrochemical Continuous Stack Scrubbers",
            "category": "industry_shutdown",
            "start_date": date(2025, 10, 5),
            "end_date": None,
            "estimated_pm25_reduction": 13.4,
            "did_effect_pct": -16.1,
            "p_value": 0.008,
            "summary": "Real-time CEMS enforcement on Manali industrial units cut SO2 and fine secondary sulfate aerosols by 16.1%.",
        },
    ],
}


def _square_wkt(lat: float, lng: float, half_deg: float = 0.022) -> str:
    min_lng, max_lng = lng - half_deg, lng + half_deg
    min_lat, max_lat = lat - half_deg, lat + half_deg
    return (
        f"POLYGON(({min_lng} {min_lat}, {max_lng} {min_lat}, "
        f"{max_lng} {max_lat}, {min_lng} {max_lat}, {min_lng} {min_lat}))"
    )


def seed_all() -> None:
    configure_logging()
    logger.info("seed_starting")
    with engine.begin() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis;"))
        conn.execute(text('CREATE EXTENSION IF NOT EXISTS "uuid-ossp";'))
    Base.metadata.create_all(bind=engine)

    with engine.begin() as conn:
        for stmt in [
            "CREATE INDEX IF NOT EXISTS idx_wards_boundary_gist ON wards USING GIST (boundary);",
            "CREATE INDEX IF NOT EXISTS idx_stations_loc_gist ON stations USING GIST (location);",
            "CREATE INDEX IF NOT EXISTS idx_grid_geom_gist ON grid_cells USING GIST (geom);",
            "CREATE INDEX IF NOT EXISTS idx_sources_loc_gist ON emission_sources USING GIST (location);",
            "CREATE INDEX IF NOT EXISTS idx_vuln_loc_gist ON vulnerable_sites USING GIST (location);",
        ]:
            conn.execute(text(stmt))

    db = SessionLocal()
    try:
        if db.query(City).count() > 0:
            logger.info("seed_already_populated")
            return

        now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
        city_map: Dict[str, City] = {}

        for city_code, profile in CITY_PROFILES.items():
            city = City(
                code=city_code,
                name=profile["name"],
                state=profile["state"],
                center_lat=profile["center_lat"],
                center_lng=profile["center_lng"],
                config=profile,
                is_active=True,
            )
            db.add(city)
            db.flush()
            city_map[city_code] = city

            wards_cfg = CITY_WARDS_CONFIG[city_code]
            for idx, wcfg in enumerate(wards_cfg):
                wlat = profile["center_lat"] + wcfg["dlat"]
                wlng = profile["center_lng"] + wcfg["dlng"]
                ward = Ward(
                    city_id=city.id,
                    ward_code=wcfg["code"],
                    name=wcfg["name"],
                    boundary=WKTElement(_square_wkt(wlat, wlng, 0.022), srid=4326),
                    centroid_lat=wlat,
                    centroid_lng=wlng,
                    area_km2=round(14.5 + idx * 1.8, 1),
                    population=wcfg["pop"],
                    elderly_ratio=round(0.09 + (idx % 3) * 0.025, 3),
                    outdoor_worker_ratio=round(0.18 + (idx % 4) * 0.035, 3),
                )
                db.add(ward)
                db.flush()

                # Monitoring station in ward
                ext_id = f"CPCB-{wcfg['code']}"
                station = Station(
                    city_id=city.id,
                    ward_id=ward.id,
                    external_id=ext_id,
                    name=f"{wcfg['name']} CAAQMS",
                    source_provider="cpcb",
                    location=WKTElement(f"POINT({wlng} {wlat})", srid=4326),
                    lat=wlat,
                    lng=wlng,
                    status="active",
                )
                db.add(station)
                db.flush()

                # 72 hours of historical readings (every 3h + latest hour = 25 points)
                for h in range(72, -1, -3):
                    ts = now - timedelta(hours=h)
                    syn = generate_synthetic_reading(city_code, ext_id, ts, station_bias=wcfg["bias"])
                    db.add(StationReading(station_id=station.id, **syn))

                # 4x 1km grid cells per ward
                for gi, (glat_off, glng_off) in enumerate([(-0.008, -0.008), (-0.008, 0.008), (0.008, -0.008), (0.008, 0.008)]):
                    clat = wlat + glat_off
                    clng = wlng + glng_off
                    db.add(
                        GridCell(
                            city_id=city.id,
                            ward_id=ward.id,
                            cell_code=f"{wcfg['code']}-G{gi+1}",
                            geom=WKTElement(_square_wkt(clat, clng, 0.006), srid=4326),
                            centroid_lat=clat,
                            centroid_lng=clng,
                        )
                    )

                # Registered emission sources (2 per ward)
                source_specs = [
                    ("industry", f"{wcfg['name']} Industrial Cluster", "violation" if wcfg["bias"] > 1.15 else "warning", 3 if wcfg["bias"] > 1.15 else 1),
                    ("construction", f"{wcfg['name']} Metro/Infra Site", "warning" if idx % 2 == 0 else "compliant", 2 if idx % 2 == 0 else 0),
                ]
                if idx % 2 == 1:
                    source_specs.append(("waste_hotspot", f"{wcfg['name']} Open Burning Hotspot", "violation", 4))
                if idx == 0 or idx == 3:
                    source_specs.append(("brick_kiln", f"{wcfg['name']} Peri-Urban Kiln", "violation", 2))

                for s_idx, (cat, sname, comp, vcount) in enumerate(source_specs):
                    slat = wlat + (0.006 * (s_idx - 1))
                    slng = wlng + (0.007 * ((s_idx % 2) * 2 - 1))
                    db.add(
                        EmissionSource(
                            city_id=city.id,
                            ward_id=ward.id,
                            name=sname,
                            category=cat,
                            location=WKTElement(f"POINT({slng} {slat})", srid=4326),
                            lat=slat,
                            lng=slng,
                            compliance_status=comp,
                            violation_count=vcount,
                            metadata_json={"permit_id": f"PCB-{wcfg['code']}-{s_idx+101}", "bias": wcfg["bias"]},
                        )
                    )

                # Vulnerable sites (2 per ward)
                vuln_specs = [
                    ("hospital", f"{wcfg['name']} District Hospital", 450),
                    ("school", f"{wcfg['name']} Govt Senior Sec School", 1200),
                ]
                for v_idx, (vtype, vname, cap) in enumerate(vuln_specs):
                    vlat = wlat + (0.004 if v_idx == 0 else -0.005)
                    vlng = wlng + (-0.004 if v_idx == 0 else 0.005)
                    db.add(
                        VulnerableSite(
                            city_id=city.id,
                            ward_id=ward.id,
                            name=vname,
                            site_type=vtype,
                            location=WKTElement(f"POINT({vlng} {vlat})", srid=4326),
                            lat=vlat,
                            lng=vlng,
                            capacity_estimate=cap,
                        )
                    )

            for inv in INTERVENTIONS_SEED.get(city_code, []):
                db.add(Intervention(city_id=city.id, **inv))

        # Seed RBAC Users
        users = [
            User(
                email="admin@airsense.in",
                full_name="Dr. Aarav Mehta (System Admin)",
                password_hash=hash_password("AirSense@2025"),
                role=Role.ADMIN.value,
                city_id=None,
            ),
            User(
                email="delhi.admin@airsense.in",
                full_name="Priya Sharma (City Administrator)",
                password_hash=hash_password("AirSense@2025"),
                role=Role.CITY_ADMIN.value,
                city_id=city_map["delhi"].id,
            ),
            User(
                email="officer@airsense.in",
                full_name="Inspector Rajesh Kumar (Enforcement)",
                password_hash=hash_password("AirSense@2025"),
                role=Role.ENFORCEMENT_OFFICER.value,
                city_id=city_map["delhi"].id,
            ),
        ]
        db.add_all(users)
        db.commit()
        logger.info("seed_completed_successfully", cities=len(city_map))
    finally:
        db.close()


if __name__ == "__main__":
    seed_all()
