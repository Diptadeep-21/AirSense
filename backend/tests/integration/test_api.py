from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint():
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "healthy"
    assert "demo_mode" in data


def test_metrics_endpoint():
    resp = client.get("/api/v1/metrics")
    assert resp.status_code == 200
    assert "airsense_http_requests_total" in resp.text


def test_citizen_languages_public():
    resp = client.get("/api/v1/citizen/languages")
    assert resp.status_code == 200
    langs = resp.json()
    assert set(["en", "hi", "bn", "ta", "kn", "mr"]).issubset(langs.keys())


def test_rbac_blocks_unauthenticated_enforcement():
    resp = client.get("/api/v1/enforcement/queue")
    assert resp.status_code == 401
