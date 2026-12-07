import pytest
from unittest.mock import MagicMock
from fastapi import HTTPException

from app.modules.media.storage import MediaStorageService, parse_image_payload
from app.modules.rate_limits import quota
from app.models.report import ReportMedia


def setup_function():
    quota.reset_in_memory_counters()


def test_parse_image_payload_base64_data_url():
    """Verify parsing data:image/jpeg;base64 into raw bytes."""
    data_url = "data:image/jpeg;base64,/9j/4AAQSkZJRg=="
    data_bytes, mime, ext = parse_image_payload(data_url)
    assert mime == "image/jpeg"
    assert ext == "jpg"
    assert len(data_bytes) > 0


def test_r2_storage_hard_cap_circuit_breaker(monkeypatch):
    """Verify upload is blocked with HTTP 507 when 9.0 GB storage hard cap is reached."""
    mock_db = MagicMock()
    # Mock current total storage to be 9.001 GB
    monkeypatch.setattr(
        "app.modules.media.storage.get_total_storage_bytes", lambda db: 9_001_000_000
    )

    with pytest.raises(HTTPException) as exc_info:
        MediaStorageService.upload_evidence(
            db=mock_db,
            report_id="REP-CAP-TEST",
            image_input="data:image/jpeg;base64,/9j/4AAQSkZJRg==",
        )
    assert exc_info.value.status_code == 507
    assert "hard quota reached" in exc_info.value.detail


def test_r2_class_a_monthly_quota_circuit_breaker(monkeypatch):
    """Verify upload is blocked with HTTP 507 when monthly Class A operation limit (850k) is reached."""
    mock_db = MagicMock()
    monkeypatch.setattr("app.modules.media.storage.get_total_storage_bytes", lambda db: 1_000_000)
    monkeypatch.setattr("app.modules.media.storage.get_monthly_class_a_count", lambda db: 850_001)

    with pytest.raises(HTTPException) as exc_info:
        MediaStorageService.upload_evidence(
            db=mock_db,
            report_id="REP-CAP-TEST",
            image_input="data:image/jpeg;base64,/9j/4AAQSkZJRg==",
        )
    assert exc_info.value.status_code == 507
    assert "Class A monthly operation quota reached" in exc_info.value.detail


def test_r2_class_b_monthly_quota_circuit_breaker(monkeypatch):
    """Verify read is blocked with HTTP 507 when monthly Class B operation limit (8.5M) is reached."""
    mock_db = MagicMock()
    monkeypatch.setattr("app.modules.media.storage.get_monthly_class_b_count", lambda db: 8_500_001)

    mock_media = ReportMedia(
        storage_backend="local_mock",
        object_key="reports/test/display.jpg",
        media_type="image/jpeg",
        inline_data="data:image/jpeg;base64,/9j/4AAQSkZJRg==",
    )

    with pytest.raises(HTTPException) as exc_info:
        MediaStorageService.get_media_content(db=mock_db, media=mock_media)

    assert exc_info.value.status_code == 507
    assert "Class B monthly operation quota reached" in exc_info.value.detail


def test_storage_soft_cap_check(monkeypatch):
    """Verify soft cap (8.0 GB) detection."""
    mock_db = MagicMock()
    monkeypatch.setattr("app.modules.media.storage.get_total_storage_bytes", lambda db: 8_100_000_000)
    assert MediaStorageService.is_storage_soft_cap_reached(mock_db) is True

    monkeypatch.setattr("app.modules.media.storage.get_total_storage_bytes", lambda db: 5_000_000_000)
    assert MediaStorageService.is_storage_soft_cap_reached(mock_db) is False
