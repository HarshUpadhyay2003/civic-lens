import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from app.main import app
from app.core.db import engine, check_db_and_postgis

client = TestClient(app)

TEST_REPORT_IDS = [
    "REP-TEST-9901",
    "REP-TEST-IDEMPOTENT",
    "REP-NEARBY-01",
    "REP-NEARBY-02",
    "REP-META-PRESERVE",
    "REP-IMAGE-FALLBACK",
]


def is_live_db_available() -> bool:
    status = check_db_and_postgis()
    return status.get("connected", False) and status.get("postgis_available", False)


@pytest.fixture(autouse=True)
def setup_and_teardown_db():
    if not is_live_db_available():
        pytest.skip("PostgreSQL database is offline or PostGIS is not available")

    # Cleanup test reports
    with engine.begin() as conn:
        conn.execute(
            text("DELETE FROM reports WHERE id = ANY(:ids);"),
            {"ids": TEST_REPORT_IDS},
        )
    yield
    with engine.begin() as conn:
        conn.execute(
            text("DELETE FROM reports WHERE id = ANY(:ids);"),
            {"ids": TEST_REPORT_IDS},
        )


def test_db_connection_and_postgis_extension():
    """Verify direct connection to PostgreSQL and PostGIS extension presence."""
    with engine.connect() as conn:
        version = conn.execute(text("SELECT PostGIS_Full_Version();")).scalar()
        assert version is not None
        assert "POSTGIS" in str(version)


def test_report_creation_and_retrieval_flow():
    """Verify end-to-end report insertion, spatial POINT creation, timestamp preservation, and retrieval."""
    test_report_id = "REP-TEST-9901"

    payload = {
        "id": test_report_id,
        "category": "garbage-accumulation",
        "categoryLabel": "Garbage Accumulation",
        "status": "REPORTED",
        "userConfirmed": True,
        "groupedCount": 1,
        "latitude": 26.800944,
        "longitude": 82.716326,
        "gpsAccuracyMeters": 4.5,
        "locationSource": "device_geolocation",
        "locationStatus": "SUCCESS",
        "positionTimestamp": "2026-09-30T12:56:17.000Z",
        "capturedAt": "2026-09-30T12:56:18.000Z",
        "submittedAt": "2026-09-30T12:56:24.000Z",
        "image": "data:image/jpeg;base64,samplebase64data",
    }

    # 1. POST Report
    response = client.post("/api/v1/reports", json=payload)
    assert response.status_code == 201
    saved_data = response.json()

    assert saved_data["id"] == test_report_id
    assert saved_data["latitude"] == pytest.approx(26.800944)
    assert saved_data["longitude"] == pytest.approx(82.716326)
    assert saved_data["gpsAccuracyMeters"] == pytest.approx(4.5)
    assert "2026-09-30T12:56:17" in saved_data["positionTimestamp"]
    assert "2026-09-30T12:56:18" in saved_data["capturedAt"]
    assert "2026-09-30T12:56:24" in saved_data["submittedAt"]

    # 2. GET Report by ID
    get_res = client.get(f"/api/v1/reports/{test_report_id}")
    assert get_res.status_code == 200
    fetched = get_res.json()
    assert fetched["id"] == test_report_id

    # 3. GET List Reports
    list_res = client.get("/api/v1/reports")
    assert list_res.status_code == 200
    all_reports = list_res.json()
    assert any(r["id"] == test_report_id for r in all_reports)
