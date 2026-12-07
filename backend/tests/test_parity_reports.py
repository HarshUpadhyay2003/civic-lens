import re
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from unittest.mock import MagicMock

from app.main import app
from app.core.db import get_db
from app.modules.reports.service import (
    CROCKFORD_ALPHABET,
    generate_crockford_code,
    validate_mandatory_gps,
)

client = TestClient(app)


def test_crockford_alphabet_excludes_confusing_chars():
    """Verify Crockford Base32 alphabet excludes I, L, O, U to avoid visual confusion."""
    for forbidden in ("I", "L", "O", "U"):
        assert (
            forbidden not in CROCKFORD_ALPHABET
        ), f"Forbidden character {forbidden} found in alphabet"
    assert len(CROCKFORD_ALPHABET) == 32


def test_crockford_reference_format():
    """Verify generated code matches 6-character Crockford string."""
    code = generate_crockford_code(6)
    assert len(code) == 6
    assert re.match(r"^[0-9A-HJKMNP-Z]{6}$", code) is not None


def test_validate_mandatory_gps_valid():
    """Verify standard valid GPS coordinates pass without exception."""
    validate_mandatory_gps(
        latitude=26.8009,
        longitude=82.7163,
        location_status="SUCCESS",
        gps_accuracy_meters=4.5,
    )


def test_validate_mandatory_gps_rejects_acquiring():
    """Verify submission is rejected if GPS status is ACQUIRING."""
    with pytest.raises(HTTPException) as exc:
        validate_mandatory_gps(
            latitude=26.8009,
            longitude=82.7163,
            location_status="ACQUIRING",
            gps_accuracy_meters=10.0,
        )
    assert exc.value.status_code == 400
    assert "still in progress" in exc.value.detail


def test_validate_mandatory_gps_rejects_accuracy_over_50m():
    """Verify submission is rejected if GPS accuracy exceeds 50 meters."""
    with pytest.raises(HTTPException) as exc:
        validate_mandatory_gps(
            latitude=26.8009,
            longitude=82.7163,
            location_status="LOW_ACCURACY",
            gps_accuracy_meters=55.2,
        )
    assert exc.value.status_code == 400
    assert "greater than 50 meters" in exc.value.detail


def test_validate_mandatory_gps_rejects_missing_coordinates():
    """Verify submission is rejected if latitude or longitude is None or invalid."""
    with pytest.raises(HTTPException) as exc:
        validate_mandatory_gps(
            latitude=None,
            longitude=82.7163,
            location_status="SUCCESS",
            gps_accuracy_meters=5.0,
        )
    assert exc.value.status_code == 400
    assert "missing or invalid" in exc.value.detail


def test_validate_mandatory_gps_rejects_out_of_bounds():
    """Verify submission is rejected if coordinates exceed geographic bounds."""
    with pytest.raises(HTTPException) as exc:
        validate_mandatory_gps(
            latitude=95.0,
            longitude=82.7163,
            location_status="SUCCESS",
            gps_accuracy_meters=5.0,
        )
    assert exc.value.status_code == 400
    assert "Invalid geographic coordinates" in exc.value.detail


def test_post_report_endpoint_rejects_acquiring_gps():
    """Verify POST /api/v1/reports returns HTTP 400 if locationStatus is ACQUIRING."""
    mock_db = MagicMock()
    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        payload = {
            "id": "REP-ACQ-TEST",
            "category": "garbage-accumulation",
            "categoryLabel": "Garbage Accumulation",
            "latitude": 26.8009,
            "longitude": 82.7163,
            "gpsAccuracyMeters": 5.0,
            "locationStatus": "ACQUIRING",
            "capturedAt": "2026-11-24T12:00:00Z",
            "image": "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
        }
        response = client.post("/api/v1/reports", json=payload)
        assert response.status_code == 400
        assert "acquisition is still in progress" in response.json()["detail"]
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_post_report_endpoint_rejects_accuracy_over_50m():
    """Verify POST /api/v1/reports returns HTTP 400 if accuracy > 50m."""
    mock_db = MagicMock()
    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        payload = {
            "id": "REP-INACC-TEST",
            "category": "overflowing-bin",
            "categoryLabel": "Overflowing Bin",
            "latitude": 26.8009,
            "longitude": 82.7163,
            "gpsAccuracyMeters": 65.0,
            "locationStatus": "LOW_ACCURACY",
            "capturedAt": "2026-11-24T12:00:00Z",
            "image": "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
        }
        response = client.post("/api/v1/reports", json=payload)
        assert response.status_code == 400
        assert "greater than 50 meters" in response.json()["detail"]
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_get_reports_endpoint_structure():
    """Verify GET /api/v1/reports returns valid schema with mock database."""
    mock_db = MagicMock()
    mock_db.scalars.return_value.all.return_value = []

    def override_get_db():
        yield mock_db

    app.dependency_overrides[get_db] = override_get_db
    try:
        response = client.get("/api/v1/reports")
        assert response.status_code == 200
        assert isinstance(response.json(), list)
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_privacy_coordinate_deterministic_offset():
    """Verify deterministic per-report geoprivacy offset (~80m-140m) protects exact coordinates."""
    import math
    from app.modules.reports.service import obfuscate_coordinates, snap_to_grid

    exact_lat = 26.804123
    exact_lng = 82.716389

    # 1. Determinism: calling with the same ID must produce identical coordinates
    lat1, lng1 = obfuscate_coordinates(exact_lat, exact_lng, "REP-DETERMINISTIC-1")
    lat2, lng2 = obfuscate_coordinates(exact_lat, exact_lng, "REP-DETERMINISTIC-1")
    assert lat1 == lat2
    assert lng1 == lng2

    # 2. Offset radius: distance between exact and obfuscated must be between 79m and 141m
    d_lat_m = (lat1 - exact_lat) * 111320.0
    d_lng_m = (lng1 - exact_lng) * 111320.0 * math.cos(math.radians(exact_lat))
    dist_m = math.sqrt(d_lat_m**2 + d_lng_m**2)
    assert 79.0 <= dist_m <= 141.0, f"Distance {dist_m:.2f}m is outside 80-140m range"

    # 3. Non-collapsing: two nearby reports (~50m apart) must not collapse onto identical coordinates
    nearby_lat = exact_lat + 0.00045  # ~50m offset
    nearby_lng = exact_lng
    n_lat, n_lng = obfuscate_coordinates(nearby_lat, nearby_lng, "REP-DETERMINISTIC-2")
    assert (lat1, lng1) != (n_lat, n_lng)

    # 4. Legacy snap_to_grid helper remains functional
    assert snap_to_grid(exact_lat) == 26.8040
    assert snap_to_grid(exact_lng) == 82.7160


def test_report_response_includes_nearby_area_and_snapped_coords():
    """Verify _format_report_response includes nearbyArea and protects exact coordinates."""
    from datetime import datetime, timezone
    from app.api.v1.reports import _format_report_response
    from app.models.report import Report
    from app.modules.reports.service import obfuscate_coordinates

    mock_report = MagicMock(spec=Report)
    mock_report.id = "REP-TEST-1234"
    mock_report.category = "garbage-accumulation"
    mock_report.category_label = "Garbage Accumulation"
    mock_report.operational_status = "reported"
    mock_report.user_confirmed = True
    mock_report.latitude = 26.804123
    mock_report.longitude = 82.716389
    mock_report.gps_accuracy_meters = 4.2
    mock_report.location_source = "device_geolocation"
    mock_report.location_status = "SUCCESS"
    mock_report.position_timestamp = datetime.now(timezone.utc)
    mock_report.captured_at = datetime.now(timezone.utc)
    mock_report.submitted_at = datetime.now(timezone.utc)
    mock_report.media = []

    res = _format_report_response(mock_report, ref_code="CLN-ABC123")

    assert res.referenceCode == "CLN-ABC123"
    assert res.nearbyArea == "Verified Neighborhood Area"
    assert res.generalizedLocationLabel == "Verified Neighborhood Area"
    # Exact coordinates must not be exposed on public APIs
    assert res.latitude != mock_report.latitude
    assert res.longitude != mock_report.longitude
    # Must match deterministic obfuscate_coordinates
    exp_lat, exp_lng = obfuscate_coordinates(mock_report.latitude, mock_report.longitude, mock_report.id)
    assert res.latitude == exp_lat
    assert res.longitude == exp_lng


def test_get_report_by_public_reference_code():
    """Verify GET /api/v1/reports/{id} supports resolving via public token CLN-XXXXXX."""
    from datetime import datetime, timezone
    from app.models.report import Report, PublicReference

    mock_db = MagicMock()
    mock_report = MagicMock(spec=Report)
    mock_report.id = "REP-UUID-123"
    mock_report.category = "open-dumping"
    mock_report.category_label = "Open Dumping"
    mock_report.operational_status = "reported"
    mock_report.user_confirmed = True
    mock_report.latitude = 26.8000
    mock_report.longitude = 82.7160
    mock_report.gps_accuracy_meters = 3.5
    mock_report.location_source = "device_geolocation"
    mock_report.location_status = "SUCCESS"
    mock_report.position_timestamp = datetime.now(timezone.utc)
    mock_report.captured_at = datetime.now(timezone.utc)
    mock_report.submitted_at = datetime.now(timezone.utc)
    mock_report.media = []

    mock_pref = MagicMock(spec=PublicReference)
    mock_pref.public_token = "CLN-XYZ789"
    mock_pref.entity_type = "report"
    mock_pref.entity_id = "REP-UUID-123"

    # When queried by CLN-XYZ789 directly on Report, returns None, then finds pref, then loads report
    def mock_db_get(model, pk):
        if pk == "REP-UUID-123":
            return mock_report
        return None

    mock_db.get.side_effect = mock_db_get
    mock_db.scalars.return_value.first.return_value = mock_pref

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        response = client.get("/api/v1/reports/CLN-XYZ789")
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == "REP-UUID-123"
        assert data["referenceCode"] == "CLN-XYZ789"
        assert data["nearbyArea"] == "Verified Neighborhood Area"
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_get_reports_with_filter_query_params():
    """Verify GET /api/v1/reports supports status, category, days, radius_km, and sort filters."""
    from datetime import datetime, timedelta, timezone
    from app.models.report import Report

    now = datetime.now(timezone.utc)

    def _make_report(
        rid: str,
        cat: str,
        label: str,
        op_status: str,
        lat: float,
        lng: float,
        days_ago: int,
    ):
        r = MagicMock(spec=Report)
        r.id = rid
        r.category = cat
        r.category_label = label
        r.operational_status = op_status
        r.user_confirmed = True
        r.latitude = lat
        r.longitude = lng
        r.gps_accuracy_meters = 5.0
        r.location_source = "device_geolocation"
        r.location_status = "SUCCESS"
        ts = now - timedelta(days=days_ago)
        r.position_timestamp = ts
        r.captured_at = ts
        r.submitted_at = ts
        r.media = []
        return r

    r_near_recent = _make_report(
        "REP-1", "overflowing-bin", "Overflowing bin", "reported", 26.8000, 82.7160, 2
    )
    r_far_recent = _make_report(
        "REP-2", "overflowing-bin", "Overflowing bin", "reported", 26.9000, 82.7160, 1
    )
    r_near_old = _make_report(
        "REP-3", "open-dumping", "Open dumping", "resolved", 26.8010, 82.7165, 45
    )

    mock_db = MagicMock()

    def _scalars_side_effect(*args, **kwargs):
        res = MagicMock()
        # First call returns reports, second call returns PublicReference list (empty)
        if not hasattr(_scalars_side_effect, "called"):
            _scalars_side_effect.called = True
            res.all.return_value = [r_near_recent, r_far_recent, r_near_old]
        else:
            res.all.return_value = []
        return res

    mock_db.scalars.side_effect = _scalars_side_effect

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        # 1. Filter by status=REPORTED, category=overflowing-bin, days=7, radius_km=2, sort=nearest
        res = client.get(
            "/api/v1/reports",
            params={
                "status": "REPORTED",
                "category": "overflowing-bin",
                "days": 7,
                "lat": 26.8000,
                "lng": 82.7160,
                "radius_km": 2.0,
                "sort": "nearest",
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert len(data) == 1
        assert data[0]["id"] == "REP-1"

        # 2. Unfiltered sort=oldest
        _scalars_side_effect.called = False
        delattr(_scalars_side_effect, "called")
        res_oldest = client.get("/api/v1/reports", params={"sort": "oldest"})
        assert res_oldest.status_code == 200
        ids_oldest = [item["id"] for item in res_oldest.json()]
        assert ids_oldest == ["REP-3", "REP-1", "REP-2"]
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_consent_metadata_persistence_and_soft_cap_skips_training_original():
    """Verify consent_notice_version/consent_accepted_at persist and 8.0 GB soft cap skips training_original."""
    from unittest.mock import patch
    from app.modules.reports.service import create_parity_report
    from app.models.report import Report

    mock_db = MagicMock()
    mock_db.get.return_value = None
    mock_db.scalars.return_value.first.return_value = None

    uploaded_roles: list[str] = []

    def _fake_upload(db, report_id, image_input, media_role="display_compressed", is_primary=True):
        uploaded_roles.append(media_role)
        return MagicMock()

    with (
        patch("app.modules.reports.service.MediaStorageService.upload_evidence", side_effect=_fake_upload),
        patch("app.modules.reports.service.MediaStorageService.is_storage_soft_cap_reached", return_value=True),
    ):
        report, ref_code = create_parity_report(
            db=mock_db,
            report_id="REP-CONSENT-TEST-1",
            category="overflowing-bin",
            category_label="Overflowing bin",
            image_data="data:image/jpeg;base64,/9j/4AAQSkZJRg==",
            uncompressed_image_data="data:image/jpeg;base64,/9j/4AAQSkZJRg==",
            latitude=26.8009,
            longitude=82.7163,
            gps_accuracy_meters=5.0,
            location_source="device_geolocation",
            location_status="SUCCESS",
            position_timestamp="2026-12-07T09:00:00Z",
            captured_at="2026-12-07T09:00:00Z",
            submitted_at="2026-12-07T09:00:05Z",
            user_confirmed=True,
            consent_notice_version="v1.0",
            consent_accepted_at="2026-12-07T08:59:50Z",
        )

    assert isinstance(report, Report)
    assert report.consent_notice_version == "v1.0"
    assert report.consent_accepted_at is not None
    assert ref_code.startswith("CLN-")
    # display_compressed uploaded; training_original skipped due to 8.0 GB soft cap
    assert uploaded_roles == ["display_compressed"]
