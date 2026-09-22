from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_root_health() -> None:
    """Test GET /health returns 200 OK and expected JSON."""
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "civiclens-backend"}


def test_v1_health() -> None:
    """Test GET /api/v1/health returns 200 OK and expected JSON."""
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "civiclens-backend"}
