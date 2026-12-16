# AirSense India — REST & WebSocket API Contract

Base URL: `/api/v1`
Auth: `Authorization: Bearer <access_token>` (JWT). Public citizen endpoints require no auth.

## 1. System & Health
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Liveness probe (`status`, `demo_mode`, `version`) |
| `GET` | `/ready` | Public | Readiness probe (DB + Redis connectivity) |
| `GET` | `/metrics` | Admin / Internal | Prometheus-compatible metrics |
| `GET` | `/system/connectors` | Admin | Connector health, circuit-breaker state, last sync, data origin |
| `POST` | `/system/connectors/{name}/sync` | Admin | Trigger manual ingestion run |

## 2. Authentication & RBAC
Roles: `city_admin`, `enforcement_officer`, `admin`. (Citizen routes are public.)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/login` | Public | Returns `access_token`, `refresh_token`, `user` |
| `POST` | `/auth/refresh` | Public | Refresh expired access token |
| `GET` | `/auth/me` | Authenticated | Current user profile & role |
| `GET` | `/users` | Admin | List users (paginated) |
| `POST` | `/users` | Admin | Create user with role & city assignment |
| `PATCH` | `/users/{id}` | Admin | Update role, city, or active status |

## 3. Cities, Wards & Geospatial Layers
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/cities` | Public | List configured cities with current summary AQI |
| `GET` | `/cities/{city_code}/wards` | Public | GeoJSON FeatureCollection of wards + current AQI & risk |
| `GET` | `/cities/{city_code}/stations` | Public | Live/latest station readings + quality flags + `data_origin` |
| `GET` | `/cities/{city_code}/stations/{id}/history` | Public | Time-series readings (`hours=24|72|168`) |
| `GET` | `/cities/{city_code}/heatmap` | Public | 1 km grid GeoJSON (`horizon=0|24|48|72`) |
| `GET` | `/cities/{city_code}/sources` | Public | Registered emission sources (industries, kilns, construction, waste) |
| `GET` | `/cities/{city_code}/thermal-anomalies` | Public | NASA FIRMS / synthetic fire hotspots |
| `GET` | `/cities/{city_code}/vulnerable-sites` | Public | Hospitals, schools, elderly care, outdoor worker hubs |
| `GET` | `/cities/{city_code}/wind` | Public | Wind vectors grid for map overlay |

## 4. Source Attribution Engine
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/cities/{city_code}/wards/{ward_id}/attribution` | Public | Current 6-category % breakdown, confidence score, SHAP top factors, plain-language "why" |
| `POST` | `/cities/{city_code}/attribution/recompute` | City Admin / Admin | Re-run attribution model for city |

## 5. Hyperlocal Forecasting Engine
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/cities/{city_code}/wards/{ward_id}/forecast` | Public | 24/48/72h hourly/3-hourly PM2.5 & AQI with `[lower, upper]` prediction intervals |
| `GET` | `/models/performance` | City Admin / Admin | MAE, RMSE, Skill Score vs Persistence baseline, backtest series, model card metadata |
| `POST` | `/models/retrain` | Admin | Trigger forecast model retraining & MLflow logging |

## 6. Enforcement Intelligence
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/enforcement/queue` | Enforcement / City Admin | Prioritized inspection queue (`city_code`, `status`, `sort`) |
| `POST` | `/enforcement/queue/generate` | Enforcement / City Admin | Run Enforcement Agent to correlate hotspots + wind + attribution |
| `POST` | `/enforcement/routes/optimize` | Enforcement / City Admin | TSP route optimization for selected inspection tasks |
| `PATCH` | `/enforcement/tasks/{id}/status` | Enforcement / City Admin | Transition `recommended → assigned → in_progress → resolved/escalated` (writes AuditLog) |
| `GET` | `/enforcement/tasks/{id}/evidence.pdf` | Enforcement / City Admin | Downloadable PDF Evidence Pack |
| `GET` | `/enforcement/audit-logs` | City Admin / Admin | Filterable audit trail |

## 7. Citizen Health Advisory & Channels
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/citizen/wards/{ward_id}/advisory` | Public | Query param `lang=en|hi|bn|ta|kn|mr`. Returns risk score, advisory text, `generation_mode`, `data_origin` |
| `POST` | `/citizen/simulate-channel` | Public / City Admin | Generate mock IVR script, SMS (160-char), and WhatsApp Rich Payload for a ward & language |

## 8. Multi-City Comparison & Interventions
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/compare/cities` | City Admin / Admin | Multi-city AQI trends, bad days count, compliance % (`city_codes=delhi,mumbai,...`) |
| `GET` | `/compare/cities/{city_code}/comparable` | City Admin / Admin | Cosine-similarity match on climate, density, source mix + lessons learned |
| `GET` | `/compare/interventions` | City Admin / Admin | Before/after & Difference-in-Differences impact analysis |

## 9. Multi-Agent & "Ask AirSense"
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/assistant/ask` | City Admin / Enforcement / Admin | Natural-language query; Orchestrator invokes tool-calling agents and returns answer + cited API data + trace ID |
| `GET` | `/agents/decisions` | City Admin / Admin | Traceability log of all agent decisions |

## 10. Exports & Real-Time
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/export/stations.csv` | Public | CSV export of station readings |
| `GET` | `/export/wards.geojson` | Public | GeoJSON export of ward AQI & attribution |
| `WS` | `/ws/live/{city_code}` | Public | Live station updates, spike alerts, and enforcement status events |
