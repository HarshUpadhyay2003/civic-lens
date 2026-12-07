import secrets
import uuid
import math
import hashlib
import logging
from datetime import datetime, timezone
from typing import Optional, Tuple
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import select
from geoalchemy2.functions import ST_SetSRID, ST_MakePoint

from app.core.config import get_settings
from app.models.report import Report, PublicReference, ReportStatusHistory
from app.modules.media.storage import MediaStorageService

logger = logging.getLogger(__name__)
settings = get_settings()

# Crockford's Base32 alphabet (excludes I, L, O, U to avoid visual confusion)
CROCKFORD_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"


def generate_crockford_code(length: int = 6) -> str:
    """Generates a non-sequential Crockford Base32 string (e.g., 6 chars)."""
    return "".join(secrets.choice(CROCKFORD_ALPHABET) for _ in range(length))


def generate_unique_public_reference(db: Session, max_attempts: int = 5) -> str:
    """
    Generates a unique reference code formatted as CLN-XXXXXX.
    Checks public_references table for collisions.
    """
    for _ in range(max_attempts):
        code = f"CLN-{generate_crockford_code(6)}"
        stmt = select(PublicReference).where(PublicReference.public_token == code)
        existing = db.scalars(stmt).first()
        if not existing:
            return code

    # Fallback to 8 chars if collision space is tight
    return f"CLN-{generate_crockford_code(8)}"


def snap_to_grid(val: float, step: float = 0.002) -> float:
    """Legacy helper: Snaps a coordinate to a ~200m grid (0.002 degrees ~ 222m)."""
    return round(round(val / step) * step, 4)


def obfuscate_coordinates(
    latitude: Optional[float], longitude: Optional[float], report_id: str
) -> Tuple[Optional[float], Optional[float]]:
    """
    Applies a deterministic per-report geoprivacy offset (~80m–140m radius) derived
    from SHA-256(report_id).

    Protects citizen house-level privacy while ensuring stable public coordinates
    that never collapse onto rigid grid lines or stack identical coordinates.
    """
    if latitude is None or longitude is None:
        return None, None

    digest = hashlib.sha256(report_id.encode("utf-8")).digest()
    # Uniform angle in [0, 2*pi)
    angle_val = int.from_bytes(digest[0:4], "big") / 0xFFFFFFFF
    angle = angle_val * 2 * math.pi

    # Uniform radius in [80.0, 140.0] meters
    radius_val = int.from_bytes(digest[4:8], "big") / 0xFFFFFFFF
    radius_m = 80.0 + radius_val * 60.0

    # 1 deg latitude ~ 111,320 meters
    delta_lat = (radius_m * math.sin(angle)) / 111320.0
    cos_lat = math.cos(math.radians(latitude))
    delta_lng = (radius_m * math.cos(angle)) / (111320.0 * max(abs(cos_lat), 0.01))

    return round(latitude + delta_lat, 5), round(longitude + delta_lng, 5)


def validate_mandatory_gps(
    latitude: Optional[float],
    longitude: Optional[float],
    location_status: str,
    gps_accuracy_meters: Optional[float],
) -> None:
    """
    Strict GPS validation matching client useGeolocation.ts:
    1. Rejects submissions if GPS is still ACQUIRING.
    2. Rejects unusable location statuses.
    3. Rejects missing, NaN, or non-finite coordinates.
    4. Rejects out-of-bound coordinates.
    5. Rejects accuracy > 50 meters.
    """
    if location_status == "ACQUIRING":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot submit report while GPS acquisition is still in progress.",
        )

    if location_status not in ("SUCCESS", "LOW_ACCURACY"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f'Cannot submit report without an accepted GPS fix (received status: "{location_status}").',
        )

    if (
        latitude is None
        or longitude is None
        or not isinstance(latitude, (int, float))
        or not isinstance(longitude, (int, float))
        or math.isnan(latitude)
        or math.isnan(longitude)
        or math.isinf(latitude)
        or math.isinf(longitude)
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mandatory GPS coordinates missing or invalid: finite latitude and longitude are required.",
        )

    if not (-90.0 <= latitude <= 90.0 and -180.0 <= longitude <= 180.0):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid geographic coordinates: latitude must be between -90 and 90, longitude between -180 and 180.",
        )

    if gps_accuracy_meters is not None and gps_accuracy_meters > 50.0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot submit report with GPS accuracy greater than 50 meters (received: {gps_accuracy_meters:.1f}m). Please wait for a better GPS fix.",
        )


def create_parity_report(
    db: Session,
    report_id: Optional[str],
    category: str,
    category_label: str,
    image_data: str,
    uncompressed_image_data: Optional[str],
    latitude: float,
    longitude: float,
    gps_accuracy_meters: Optional[float],
    location_source: str,
    location_status: str,
    position_timestamp: Optional[str],
    captured_at: str,
    submitted_at: Optional[str],
    user_confirmed: bool = True,
    consent_notice_version: Optional[str] = "v1.0",
    consent_accepted_at: Optional[str] = None,
) -> Tuple[Report, str]:
    """
    Creates a new report in the V0.4 database with guest ownership,
    Crockford Base32 public reference, status audit history, and media persistence.
    """
    # 1. Enforce GPS Validation
    validate_mandatory_gps(latitude, longitude, location_status, gps_accuracy_meters)

    # 2. Resolve Report ID
    effective_id = report_id.strip() if (report_id and report_id.strip()) else f"REP-{uuid.uuid4()}"

    # 3. Check for Existing Duplicate ID
    existing = db.get(Report, effective_id)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Conflict: A report with this ID already exists.",
        )

    # 4. Generate Crockford Public Reference Token
    ref_code = generate_unique_public_reference(db)

    # 5. Parse Timestamps
    def parse_iso(ts_str: Optional[str]) -> Optional[datetime]:
        if not ts_str:
            return None
        try:
            return datetime.fromisoformat(ts_str.replace("Z", "+00:00"))
        except Exception:
            return datetime.now(timezone.utc)

    cap_dt = parse_iso(captured_at) or datetime.now(timezone.utc)
    pos_dt = parse_iso(position_timestamp)
    sub_dt = parse_iso(submitted_at) or datetime.now(timezone.utc)
    consent_dt = parse_iso(consent_accepted_at)
    effective_consent_version = (
        consent_notice_version.strip()
        if consent_notice_version and consent_notice_version.strip()
        else "v1.0"
    )

    # 6. PostGIS Spatial Points: Exact (for crew dispatch) & Generalized (for citizen privacy)
    geom_point = ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)
    gen_lat, gen_lng = obfuscate_coordinates(latitude, longitude, effective_id)
    gen_geom_point = (
        ST_SetSRID(ST_MakePoint(gen_lng, gen_lat), 4326)
        if gen_lat is not None and gen_lng is not None
        else None
    )

    # 7. Create Report Record (Guest Mode: citizen_id=None)
    new_report = Report(
        id=effective_id,
        citizen_id=None,
        category=category,
        category_label=category_label,
        operational_status="reported",
        moderation_state="pending_review",
        publication_state="not_published",
        exact_location=geom_point,
        generalized_location=gen_geom_point,
        latitude=latitude,
        longitude=longitude,
        gps_accuracy_meters=gps_accuracy_meters,
        location_source=location_source or "device_geolocation",
        location_status=location_status or "SUCCESS",
        position_timestamp=pos_dt,
        captured_at=cap_dt,
        submitted_at=sub_dt,
        user_confirmed=user_confirmed,
        consent_notice_version=effective_consent_version,
        consent_accepted_at=consent_dt,
    )
    db.add(new_report)

    # 8. Create Public Reference Record
    pub_ref = PublicReference(
        public_token=ref_code,
        entity_type="report",
        entity_id=effective_id,
    )
    db.add(pub_ref)

    # 9. Create Status History Audit Trail
    status_entry = ReportStatusHistory(
        report_id=effective_id,
        from_status=None,
        to_status="reported",
        changed_by_type="citizen",
        reason="Initial guest report submission",
    )
    db.add(status_entry)

    # 10. Upload Primary Display Image
    MediaStorageService.upload_evidence(
        db=db,
        report_id=effective_id,
        image_input=image_data,
        media_role="display_compressed",
        is_primary=True,
    )

    # 11. Optionally Upload Uncompressed Training Image (Respecting 8.0 GB Soft Cap)
    if uncompressed_image_data and uncompressed_image_data.strip():
        if MediaStorageService.is_storage_soft_cap_reached(db):
            soft_gb = settings.R2_STORAGE_SOFT_CAP_BYTES / (1024**3)
            logger.warning(
                "R2 storage soft cap (%.1f GB) reached. Skipping optional uncompressed training original for report %s.",
                soft_gb,
                effective_id,
            )
        else:
            try:
                MediaStorageService.upload_evidence(
                    db=db,
                    report_id=effective_id,
                    image_input=uncompressed_image_data,
                    media_role="training_original",
                    is_primary=False,
                )
            except Exception as e:
                logger.warning("Could not persist optional training image: %s", e)

    db.commit()
    db.refresh(new_report)
    return new_report, ref_code
