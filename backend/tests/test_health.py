from unittest.mock import patch
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_root_health() -> None:
    """Test GET /health returns 200 OK and expected process liveness status."""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "civiclens-backend"
    assert "environment" in data


def test_v1_health_healthy() -> None:
    """Test GET /api/v1/health returns 200 OK when DB and PostGIS are healthy."""
    mock_db_status = {
        "connected": True,
        "postgis_available": True,
        "postgis_version": "3.5 USE_GEOS=1",
    }
    with patch("app.api.v1.health.check_db_and_postgis", return_value=mock_db_status):
        response = client.get("/api/v1/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["database"]["connected"] is True
        assert data["database"]["postgis_available"] is True


def test_v1_health_degraded() -> None:
    """Test GET /api/v1/health returns 503 Service Unavailable when DB is unreachable."""
    mock_db_status = {
        "connected": False,
        "postgis_available": False,
        "error": "connection refused",
    }
    with patch("app.api.v1.health.check_db_and_postgis", return_value=mock_db_status):
        response = client.get("/api/v1/health")
        assert response.status_code == 503
        data = response.json()
        assert data["status"] == "degraded"
        assert data["database"]["connected"] is False
