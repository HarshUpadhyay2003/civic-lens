import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.db import get_connection, init_db

client = TestClient(app)

TEST_REPORT_IDS = [
    "REP-TEST-9901",
    "REP-TEST-IDEMPOTENT",
    "REP-NEARBY-01",
    "REP-NEARBY-02",
    "REP-META-PRESERVE",
    "REP-IMAGE-FALLBACK",
]

def cleanup_test_reports():
    """Purge test fixture rows to maintain zero database pollution in development."""
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM reports WHERE id = ANY(%s);", (TEST_REPORT_IDS,))
            conn.commit()

@pytest.fixture(autouse=True)
def setup_and_teardown_db():
    init_db()
    cleanup_test_reports()
    yield
    cleanup_test_reports()

def test_db_connection_and_postgis_extension():
    """Verify direct connection to PostgreSQL and PostGIS extension presence."""
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT PostGIS_Full_Version();")
            version = cur.fetchone()
            assert version is not None
            assert "POSTGIS" in version["postgis_full_version"]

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

    # 2. Direct PostGIS Verification
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT
                    ST_AsText(location::geometry) AS geom_text,
                    ST_SRID(location::geometry) AS srid,
                    ST_X(location::geometry) AS lon,
                    ST_Y(location::geometry) AS lat
                FROM reports
                WHERE id = %s;
            """, (test_report_id,))
            row = cur.fetchone()

            assert row is not None
            assert row["srid"] == 4326
            # POINT(longitude latitude)
            assert row["geom_text"] == "POINT(82.716326 26.800944)"
            assert row["lon"] == pytest.approx(82.716326)
            assert row["lat"] == pytest.approx(26.800944)

    # 3. GET Report by ID
    get_res = client.get(f"/api/v1/reports/{test_report_id}")
    assert get_res.status_code == 200
    fetched = get_res.json()
    assert fetched["id"] == test_report_id

    # 4. GET List Reports
    list_res = client.get("/api/v1/reports")
    assert list_res.status_code == 200
    all_reports = list_res.json()
    assert any(r["id"] == test_report_id for r in all_reports)

def test_idempotent_duplicate_submission():
    """Verify that re-submitting an existing report ID updates idempotently without duplicate key errors."""
    test_id = "REP-TEST-IDEMPOTENT"
    payload = {
        "id": test_id,
        "category": "overflowing-bin",
        "categoryLabel": "Overflowing Bin",
        "status": "REPORTED",
        "userConfirmed": True,
        "groupedCount": 1,
        "latitude": 28.613939,
        "longitude": 77.209021,
        "gpsAccuracyMeters": 8.0,
        "locationSource": "device_geolocation",
        "locationStatus": "SUCCESS",
        "positionTimestamp": "2026-09-30T14:00:00.000Z",
        "capturedAt": "2026-09-30T14:00:05.000Z",
        "submittedAt": "2026-09-30T14:00:10.000Z",
        "image": "idb:sample-id",
    }

    # First submission
    res1 = client.post("/api/v1/reports", json=payload)
    assert res1.status_code == 201

    # Second submission with updated status
    payload["status"] = "VALIDATED"
    res2 = client.post("/api/v1/reports", json=payload)
    assert res2.status_code == 201
    assert res2.json()["status"] == "VALIDATED"

def test_get_nonexistent_report():
    """Verify 404 response for non-existent report ID."""
    res = client.get("/api/v1/reports/REP-NON-EXISTENT-9999")
    assert res.status_code == 404

def test_distinct_nearby_coordinates_preservation_and_postgis_distance():
    """Verify that distinct nearby locations (~15m apart) preserve coordinates without snapping, and PostGIS calculates accurate geodesic distance."""
    # Location 1: Connaught Place, Block A
    rep1_id = "REP-NEARBY-01"
    lat1, lon1 = 28.632850, 77.219500
    # Location 2: ~15 meters east
    rep2_id = "REP-NEARBY-02"
    lat2, lon2 = 28.632850, 77.219650

    p1 = {
        "id": rep1_id,
        "category": "pothole",
        "categoryLabel": "Pothole",
        "status": "REPORTED",
        "userConfirmed": True,
        "groupedCount": 1,
        "latitude": lat1,
        "longitude": lon1,
        "gpsAccuracyMeters": 3.0,
        "locationSource": "device_geolocation",
        "locationStatus": "SUCCESS",
        "positionTimestamp": "2026-10-11T10:00:00.000Z",
        "capturedAt": "2026-10-11T10:00:02.000Z",
        "submittedAt": "2026-10-11T10:00:05.000Z",
        "image": "idb:img-1",
    }
    p2 = {
        "id": rep2_id,
        "category": "pothole",
        "categoryLabel": "Pothole",
        "status": "REPORTED",
        "userConfirmed": True,
        "groupedCount": 1,
        "latitude": lat2,
        "longitude": lon2,
        "gpsAccuracyMeters": 4.0,
        "locationSource": "device_geolocation",
        "locationStatus": "SUCCESS",
        "positionTimestamp": "2026-10-11T10:01:00.000Z",
        "capturedAt": "2026-10-11T10:01:02.000Z",
        "submittedAt": "2026-10-11T10:01:05.000Z",
        "image": "idb:img-2",
    }

    res1 = client.post("/api/v1/reports", json=p1)
    res2 = client.post("/api/v1/reports", json=p2)
    assert res1.status_code == 201
    assert res2.status_code == 201

    # Check that both exist with precise distinct coordinates
    ret1 = client.get(f"/api/v1/reports/{rep1_id}").json()
    ret2 = client.get(f"/api/v1/reports/{rep2_id}").json()
    assert ret1["latitude"] == pytest.approx(lat1, abs=1e-6)
    assert ret1["longitude"] == pytest.approx(lon1, abs=1e-6)
    assert ret2["latitude"] == pytest.approx(lat2, abs=1e-6)
    assert ret2["longitude"] == pytest.approx(lon2, abs=1e-6)
    assert ret1["longitude"] != ret2["longitude"]

    # Verify PostGIS ST_Distance between the two stored points
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT ST_Distance(r1.location, r2.location) AS distance_meters
                FROM reports r1, reports r2
                WHERE r1.id = %s AND r2.id = %s;
            """, (rep1_id, rep2_id))
            row = cur.fetchone()
            assert row is not None
            dist = row["distance_meters"]
            # ~14.6 meters apart
            assert 10.0 < dist < 20.0

def test_metadata_preservation_across_idempotent_update():
    """Verify that updating a report preserves all location and timestamp metadata intact."""
    test_id = "REP-META-PRESERVE"
    payload = {
        "id": test_id,
        "category": "damaged-street-light",
        "categoryLabel": "Damaged Street Light",
        "status": "REPORTED",
        "userConfirmed": True,
        "groupedCount": 1,
        "latitude": 28.535517,
        "longitude": 77.391029,
        "gpsAccuracyMeters": 5.2,
        "locationSource": "device_geolocation",
        "locationStatus": "SUCCESS",
        "positionTimestamp": "2026-10-11T09:15:30.000Z",
        "capturedAt": "2026-10-11T09:15:32.000Z",
        "submittedAt": "2026-10-11T09:15:40.000Z",
        "image": "idb:sample-light-img",
    }

    res1 = client.post("/api/v1/reports", json=payload)
    assert res1.status_code == 201

    # Idempotent re-submission with category change / status update
    payload["status"] = "INVESTIGATING"
    payload["categoryLabel"] = "Damaged Street Light (Verified)"
    res2 = client.post("/api/v1/reports", json=payload)
    assert res2.status_code == 201

    # Retrieve and verify all original metadata remains preserved
    fetched = client.get(f"/api/v1/reports/{test_id}").json()
    assert fetched["status"] == "INVESTIGATING"
    assert fetched["latitude"] == pytest.approx(28.535517)
    assert fetched["longitude"] == pytest.approx(77.391029)
    assert fetched["gpsAccuracyMeters"] == pytest.approx(5.2)
    assert fetched["locationSource"] == "device_geolocation"
    assert fetched["locationStatus"] == "SUCCESS"
    assert "2026-10-11T09:15:30" in fetched["positionTimestamp"]
    assert "2026-10-11T09:15:32" in fetched["capturedAt"]
    assert "2026-10-11T09:15:40" in fetched["submittedAt"]

def test_invalid_or_missing_image_reference_handling():
    """Verify that reports with empty image references or idb: keys are handled safely without 500 errors."""
    test_id = "REP-IMAGE-FALLBACK"
    payload = {
        "id": test_id,
        "category": "fallen-tree",
        "categoryLabel": "Fallen Tree",
        "status": "REPORTED",
        "userConfirmed": True,
        "groupedCount": 1,
        "latitude": 28.704060,
        "longitude": 77.102493,
        "gpsAccuracyMeters": 6.1,
        "locationSource": "device_geolocation",
        "locationStatus": "SUCCESS",
        "positionTimestamp": "2026-10-11T08:00:00.000Z",
        "capturedAt": "2026-10-11T08:00:02.000Z",
        "submittedAt": "2026-10-11T08:00:05.000Z",
        "image": "",  # Empty image reference
    }

    res = client.post("/api/v1/reports", json=payload)
    assert res.status_code == 201
    saved = res.json()
    assert saved["id"] == test_id
    assert saved["image"] == ""

    # Fetch report to confirm it returns without error
    fetched = client.get(f"/api/v1/reports/{test_id}").json()
    assert fetched["id"] == test_id

