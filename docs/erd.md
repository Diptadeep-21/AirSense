# AirSense India — Entity Relationship Diagram & Data Model

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    CITIES ||--o{ WARDS : contains
    CITIES ||--o{ STATIONS : hosts
    CITIES ||--o{ EMISSION_SOURCES : registers
    CITIES ||--o{ VULNERABLE_SITES : has
    CITIES ||--o{ INTERVENTIONS : implements
    CITIES ||--o{ GRID_CELLS : divides_into

    STATIONS ||--o{ STATION_READINGS : records
    WARDS ||--o{ ATTRIBUTION_RESULTS : has
    WARDS ||--o{ HEALTH_ADVISORIES : receives
    GRID_CELLS ||--o{ FORECAST_RESULTS : predicts

    EMISSION_SOURCES ||--o{ INSPECTION_TASKS : triggers
    WARDS ||--o{ INSPECTION_TASKS : located_in
    USERS ||--o{ INSPECTION_TASKS : assigned_to
    INSPECTION_TASKS ||--o{ AUDIT_LOGS : tracks

    USERS ||--o{ AGENT_DECISION_LOGS : initiates

    CITIES {
        uuid id PK
        string code UK "e.g. delhi, mumbai"
        string name
        string state
        float center_lat
        float center_lng
        jsonb config "climate_zone, baselines, demo_profile"
        boolean is_active
    }

    WARDS {
        uuid id PK
        uuid city_id FK
        string ward_code
        string name
        geometry boundary "MultiPolygon 4326 GiST"
        float area_km2
        int population
        float elderly_ratio
        float outdoor_worker_ratio
    }

    STATIONS {
        uuid id PK
        uuid city_id FK
        uuid ward_id FK
        string external_id
        string name
        string source_provider "cpcb, openaq, demo"
        geometry location "Point 4326 GiST"
        string status "active, offline, maintenance"
    }

    STATION_READINGS {
        bigint id PK
        uuid station_id FK
        timestamptz recorded_at PK "Partition key"
        float pm25
        float pm10
        float no2
        float so2
        float co
        float o3
        int aqi
        string aqi_category
        float wind_speed
        float wind_dir_deg
        float temp_c
        float humidity_pct
        float boundary_layer_m
        string quality_flag "valid, suspect, interpolated"
        string data_origin "live, cached, synthetic_demo"
    }

    GRID_CELLS {
        uuid id PK
        uuid city_id FK
        uuid ward_id FK
        string cell_code "1km grid ID"
        geometry geom "Polygon 4326 GiST"
        float centroid_lat
        float centroid_lng
    }

    FORECAST_RESULTS {
        bigint id PK
        uuid cell_id FK
        timestamptz forecast_run_at
        timestamptz target_time
        int horizon_hours "24, 48, 72"
        float pm25_pred
        float pm25_lower
        float pm25_upper
        int aqi_pred
        string model_version
        string data_origin
    }

    ATTRIBUTION_RESULTS {
        uuid id PK
        uuid ward_id FK
        timestamptz computed_at
        float vehicular_pct
        float construction_dust_pct
        float industrial_pct
        float biomass_burning_pct
        float residential_pct
        float regional_transport_pct
        float confidence_score
        jsonb top_factors "Plain language + SHAP weights"
        string data_origin
    }

    EMISSION_SOURCES {
        uuid id PK
        uuid city_id FK
        uuid ward_id FK
        string name
        string category "industry, construction, brick_kiln, waste_hotspot"
        geometry location "Point 4326 GiST"
        string compliance_status "compliant, warning, violation"
        int violation_count
        jsonb metadata
    }

    VULNERABLE_SITES {
        uuid id PK
        uuid city_id FK
        uuid ward_id FK
        string name
        string site_type "hospital, school, elderly_care, transit_hub"
        geometry location "Point 4326 GiST"
        int capacity_estimate
    }

    INSPECTION_TASKS {
        uuid id PK
        uuid city_id FK
        uuid ward_id FK
        uuid source_id FK
        uuid assigned_to FK
        string status "recommended, assigned, in_progress, resolved, escalated"
        float priority_score
        float estimated_aqi_impact
        float confidence_score
        jsonb reasoning "Attribution + wind + proximity evidence"
        int route_order
        timestamptz created_at
        timestamptz updated_at
    }

    HEALTH_ADVISORIES {
        uuid id PK
        uuid ward_id FK
        timestamptz valid_from
        timestamptz valid_until
        float risk_score
        string risk_level "low, moderate, high, severe"
        string language "en, hi, bn, ta, kn, mr"
        text advisory_text
        string generation_mode "llm_gemini, template_fallback"
        jsonb channel_payloads "web, kiosk, ivr, sms, whatsapp"
    }

    INTERVENTIONS {
        uuid id PK
        uuid city_id FK
        string title
        string category "traffic_restriction, dust_control, industry_shutdown, waste_ban"
        date start_date
        date end_date
        float estimated_pm25_reduction
        float did_effect_pct "Difference-in-Differences"
        float p_value
        text summary
    }

    USERS {
        uuid id PK
        string email UK
        string full_name
        string password_hash
        string role "city_admin, enforcement_officer, admin"
        uuid city_id FK "Nullable for global admin"
        boolean is_active
    }

    AUDIT_LOGS {
        uuid id PK
        uuid actor_id FK
        string action
        string entity_type
        uuid entity_id
        jsonb old_state
        jsonb new_state
        timestamptz created_at
    }

    AGENT_DECISION_LOGS {
        uuid id PK
        uuid user_id FK
        string agent_name
        string query_or_trigger
        jsonb tools_called
        jsonb cited_sources
        text decision_summary
        float latency_ms
        timestamptz created_at
    }
```

## 2. Spatial & Performance Indexing Strategy
- **PostGIS `GiST` Indexes**: Created on `wards.boundary`, `stations.location`, `grid_cells.geom`, `emission_sources.location`, `vulnerable_sites.location`.
- **Composite Time-Series Indexes**: `(station_id, recorded_at DESC)` on `station_readings`; `(cell_id, target_time, horizon_hours)` on `forecast_results`.
- **Table Partitioning**: `station_readings` and `forecast_results` are designed with monthly PostgreSQL range partitioning on `recorded_at` / `target_time`.
- **Precomputed Tiles & GeoJSON**: Ward boundaries and 1 km grid polygons are cached in Redis per city with ETag headers for sub-50ms map rendering.
