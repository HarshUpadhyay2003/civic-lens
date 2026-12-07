import math
from datetime import datetime, timedelta, timezone
from typing import Optional, List
from fastapi import APIRouter, HTTPException, Depends, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import select, func

from app.core.db import get_db
from app.models.report import Report, PublicReference, ReportMedia
from app.modules.reports.service import create_parity_report, obfuscate_coordinates, snap_to_grid
from app.modules.media.storage import MediaStorageService

router = APIRouter(prefix="/reports", tags=["reports"])


def snap_to_grid(val: Optional[float], step: float = 0.002) -> Optional[float]:
    """Snaps coordinates to ~200m grid (0.002 deg ~ 222m) for citizen privacy."""
    if val is None:
        return None
    return round(round(val / step) * step, 4)


class ReportCreate(BaseModel):
    id: Optional[str] = Field(None, description="Unique client report ID")
    category: str
    categoryLabel: str
    status: Optional[str] = "REPORTED"
    userConfirmed: bool = True
    groupedCount: Optional[int] = 1
    latitude: float
    longitude: float
    gpsAccuracyMeters: Optional[float] = None
    locationSource: str = "device_geolocation"
    locationStatus: str = "SUCCESS"
    nearbyArea: Optional[str] = None
    generalizedLocationLabel: Optional[str] = None
    positionTimestamp: Optional[str] = None
    capturedAt: str
    submittedAt: Optional[str] = None
    image: str
    uncompressedImage: Optional[str] = None
    consentNoticeVersion: Optional[str] = None
    consent_notice_version: Optional[str] = None
    consentAcceptedAt: Optional[str] = None
    consent_accepted_at: Optional[str] = None


class ReportResponse(BaseModel):
    id: str
    referenceCode: Optional[str] = None
    category: str
    categoryLabel: str
    status: str
    userConfirmed: bool
    groupedCount: int = 1
    latitude: float
    longitude: float
    gpsAccuracyMeters: Optional[float] = None
    locationSource: str
    locationStatus: str
    nearbyArea: Optional[str] = "Verified Neighborhood Area"
    generalizedLocationLabel: Optional[str] = "Verified Neighborhood Area"
    positionTimestamp: Optional[str] = None
    capturedAt: str
    submittedAt: str
    image: str
    referenceToken: Optional[str] = None


def _format_report_response(report: Report, ref_code: Optional[str] = None) -> ReportResponse:
    # Resolve public reference token if not directly passed
    token = ref_code
    if not token and hasattr(report, "id"):
        pass

    primary_media = next((m for m in report.media if m.is_primary), None)
    img_str = (
        primary_media.inline_data
        if primary_media and primary_media.inline_data
        else f"/api/v1/reports/{report.id}/image"
    )

    # Return generalized display coordinates with deterministic geoprivacy offset (~80m-140m)
    if report.latitude is not None and report.longitude is not None:
        obf_lat, obf_lng = obfuscate_coordinates(report.latitude, report.longitude, report.id)
        display_lat = obf_lat if obf_lat is not None else 0.0
        display_lng = obf_lng if obf_lng is not None else 0.0
    else:
        display_lat, display_lng = 0.0, 0.0

    return ReportResponse(
        id=report.id,
        referenceCode=token,
        category=report.category,
        categoryLabel=report.category_label,
        status=report.operational_status.upper(),
        userConfirmed=report.user_confirmed,
        groupedCount=1,
        latitude=display_lat if display_lat is not None else 0.0,
        longitude=display_lng if display_lng is not None else 0.0,
        gpsAccuracyMeters=report.gps_accuracy_meters,
        locationSource=report.location_source,
        locationStatus=report.location_status,
        nearbyArea="Verified Neighborhood Area",
        generalizedLocationLabel="Verified Neighborhood Area",
        positionTimestamp=report.position_timestamp.isoformat()
        if report.position_timestamp
        else None,
        capturedAt=report.captured_at.isoformat(),
        submittedAt=report.submitted_at.isoformat(),
        image=img_str,
        referenceToken=token,
    )


_STATUS_GROUPS = {
    "REPORTED": {"reported"},
    "UNDER_REVIEW": {"under_review", "validated", "new"},
    "IN_PROGRESS": {"in_progress", "assigned"},
    "RESOLVED": {"resolved", "verified"},
}


def _haversine_meters(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Computes great-circle distance in meters between two WGS84 coordinates."""
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lam = math.radians(lng2 - lng1)
    a = (
        math.sin(d_phi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lam / 2) ** 2
    )
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _report_timestamp(report: Report) -> datetime:
    dt = getattr(report, "captured_at", None) or getattr(report, "submitted_at", None)
    if dt is None:
        return datetime.min.replace(tzinfo=timezone.utc)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _filter_and_sort_reports(
    reports: List[Report],
    status_filter: Optional[str] = None,
    category_filter: Optional[str] = None,
    days: Optional[int] = None,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    radius_km: Optional[float] = None,
    sort: Optional[str] = "newest",
) -> List[Report]:
    now = datetime.now(timezone.utc)
    norm_status = status_filter.strip().upper() if status_filter else None
    allowed_statuses = (
        _STATUS_GROUPS.get(norm_status, {norm_status.lower()})
        if norm_status and norm_status != "ALL"
        else None
    )
    norm_category = category_filter.strip().lower() if category_filter else None
    if norm_category == "all":
        norm_category = None

    filtered: List[Report] = []
    for r in reports:
        if allowed_statuses is not None:
            rep_status = (r.operational_status or "reported").strip().lower()
            if rep_status not in allowed_statuses:
                continue

        if norm_category is not None:
            rep_cat = (r.category or "").strip().lower()
            rep_label = (r.category_label or "").strip().lower()
            if rep_cat != norm_category and rep_label != norm_category:
                continue

        if days is not None:
            ts = _report_timestamp(r)
            if (now - ts) > timedelta(days=days):
                continue

        if radius_km is not None and lat is not None and lng is not None:
            if r.latitude is None or r.longitude is None:
                continue
            if _haversine_meters(lat, lng, r.latitude, r.longitude) > radius_km * 1000.0:
                continue

        filtered.append(r)

    sort_mode = (sort or "newest").strip().lower()
    if sort_mode == "nearest" and lat is not None and lng is not None:
        filtered.sort(
            key=lambda r: (
                _haversine_meters(lat, lng, r.latitude, r.longitude)
                if r.latitude is not None and r.longitude is not None
                else float("inf")
            )
        )
    elif sort_mode == "oldest":
        filtered.sort(key=_report_timestamp)
    else:
        filtered.sort(key=_report_timestamp, reverse=True)

    return filtered


@router.get("", response_model=List[ReportResponse])
def list_reports(
    status_param: Optional[str] = Query(None, alias="status"),
    category: Optional[str] = Query(None),
    days: Optional[int] = Query(None, ge=1),
    lat: Optional[float] = Query(None, ge=-90.0, le=90.0),
    lng: Optional[float] = Query(None, ge=-180.0, le=180.0),
    radius_km: Optional[float] = Query(None, gt=0.0),
    sort: Optional[str] = Query("newest"),
    db: Session = Depends(get_db),
):
    stmt = select(Report)

    if status_param and status_param.strip().lower() != "all":
        norm_status = status_param.strip().upper()
        allowed = _STATUS_GROUPS.get(norm_status, {norm_status.lower()})
        stmt = stmt.where(func.lower(Report.operational_status).in_(allowed))

    if category and category.strip().lower() != "all":
        norm_cat = category.strip().lower()
        stmt = stmt.where(func.lower(Report.category) == norm_cat)

    if days is not None:
        cutoff = datetime.now(timezone.utc) - timedelta(days=days)
        stmt = stmt.where(Report.captured_at >= cutoff)

    stmt = stmt.order_by(Report.submitted_at.desc())
    reports = list(db.scalars(stmt).all())

    reports = _filter_and_sort_reports(
        reports,
        status_filter=status_param,
        category_filter=category,
        days=days,
        lat=lat,
        lng=lng,
        radius_km=radius_km,
        sort=sort,
    )

    # Pre-fetch public references
    report_ids = [r.id for r in reports]
    ref_map: dict[str, str] = {}
    if report_ids:
        ref_stmt = select(PublicReference).where(
            PublicReference.entity_type == "report",
            PublicReference.entity_id.in_(report_ids),
        )
        for pref in db.scalars(ref_stmt).all():
            ref_map[pref.entity_id] = pref.public_token

    return [_format_report_response(r, ref_map.get(r.id)) for r in reports]


@router.get("/{report_id}", response_model=ReportResponse)
def get_report(report_id: str, db: Session = Depends(get_db)):
    report = db.get(Report, report_id)
    ref_code = None

    if not report:
        # Also support lookup by public reference code (e.g. CLN-XXXXXX)
        pref_stmt = select(PublicReference).where(
            PublicReference.public_token == report_id.upper()
        )
        pref = db.scalars(pref_stmt).first()
        if pref and pref.entity_type == "report":
            report = db.get(Report, pref.entity_id)
            ref_code = pref.public_token

    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    if not ref_code:
        ref_stmt = select(PublicReference).where(
            PublicReference.entity_type == "report",
            PublicReference.entity_id == report.id,
        )
        pref = db.scalars(ref_stmt).first()
        ref_code = pref.public_token if pref else None

    return _format_report_response(report, ref_code)


@router.get("/{report_id}/image")
def get_report_image(report_id: str, db: Session = Depends(get_db)):
    """Serves the report evidence image protected by R2 Class B quota guard."""
    report = db.get(Report, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    primary_media = next((m for m in report.media if m.is_primary), None)
    if not primary_media:
        # Check any media
        primary_media = next(iter(report.media), None)

    if not primary_media:
        raise HTTPException(status_code=404, detail="No media associated with report")

    data, content_type = MediaStorageService.get_media_content(db, primary_media)
    return Response(
        content=data,
        media_type=content_type,
        headers={"Cache-Control": "private, max-age=3600"},
    )


@router.post("", response_model=ReportResponse, status_code=status.HTTP_201_CREATED)
def submit_report(payload: ReportCreate, db: Session = Depends(get_db)):
    """Parity report submission endpoint."""
    consent_version = payload.consentNoticeVersion or payload.consent_notice_version or "v1.0"
    consent_accepted = payload.consentAcceptedAt or payload.consent_accepted_at

    report, ref_code = create_parity_report(
        db=db,
        report_id=payload.id,
        category=payload.category,
        category_label=payload.categoryLabel,
        image_data=payload.image,
        uncompressed_image_data=payload.uncompressedImage,
        latitude=payload.latitude,
        longitude=payload.longitude,
        gps_accuracy_meters=payload.gpsAccuracyMeters,
        location_source=payload.locationSource,
        location_status=payload.locationStatus,
        position_timestamp=payload.positionTimestamp,
        captured_at=payload.capturedAt,
        submitted_at=payload.submittedAt,
        user_confirmed=payload.userConfirmed,
        consent_notice_version=consent_version,
        consent_accepted_at=consent_accepted,
    )
    return _format_report_response(report, ref_code)
