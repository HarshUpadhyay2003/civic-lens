from typing import Optional, List
from datetime import datetime
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field
from app.core.db import get_connection, init_db

router = APIRouter(prefix="/reports", tags=["reports"])

class ReportCreate(BaseModel):
    id: str = Field(..., description="Unique human-readable report ID")
    category: str
    categoryLabel: str
    status: str = "REPORTED"
    userConfirmed: bool = True
    groupedCount: int = 1
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    gpsAccuracyMeters: Optional[float] = None
    locationSource: str = "device_geolocation"
    locationStatus: str = "SUCCESS"
    positionTimestamp: Optional[str] = None
    capturedAt: str
    submittedAt: Optional[str] = None
    image: str

class ReportResponse(BaseModel):
    id: str
    category: str
    categoryLabel: str
    status: str
    userConfirmed: bool
    groupedCount: int
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    gpsAccuracyMeters: Optional[float] = None
    locationSource: str
    locationStatus: str
    positionTimestamp: Optional[str] = None
    capturedAt: str
    submittedAt: str
    image: str

@router.get("", response_model=List[ReportResponse])
def list_reports():
    init_db()
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT
                    id,
                    category,
                    category_label AS "categoryLabel",
                    status,
                    user_confirmed AS "userConfirmed",
                    grouped_count AS "groupedCount",
                    latitude,
                    longitude,
                    gps_accuracy_meters AS "gpsAccuracyMeters",
                    location_source AS "locationSource",
                    location_status AS "locationStatus",
                    position_timestamp AS "positionTimestamp",
                    captured_at AS "capturedAt",
                    submitted_at AS "submittedAt",
                    image
                FROM reports
                ORDER BY submitted_at DESC;
            """)
            rows = cur.fetchall()

            reports = []
            for row in rows:
                pos_ts = row["positionTimestamp"].isoformat() if row["positionTimestamp"] else None
                cap_ts = row["capturedAt"].isoformat() if isinstance(row["capturedAt"], datetime) else str(row["capturedAt"])
                sub_ts = row["submittedAt"].isoformat() if isinstance(row["submittedAt"], datetime) else str(row["submittedAt"])

                reports.append(ReportResponse(
                    id=row["id"],
                    category=row["category"],
                    categoryLabel=row["categoryLabel"],
                    status=row["status"],
                    userConfirmed=row["userConfirmed"],
                    groupedCount=row["groupedCount"],
                    latitude=row["latitude"],
                    longitude=row["longitude"],
                    gpsAccuracyMeters=row["gpsAccuracyMeters"],
                    locationSource=row["locationSource"],
                    locationStatus=row["locationStatus"],
                    positionTimestamp=pos_ts,
                    capturedAt=cap_ts,
                    submittedAt=sub_ts,
                    image=row["image"],
                ))
            return reports

@router.get("/{report_id}", response_model=ReportResponse)
def get_report(report_id: str):
    init_db()
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT
                    id,
                    category,
                    category_label AS "categoryLabel",
                    status,
                    user_confirmed AS "userConfirmed",
                    grouped_count AS "groupedCount",
                    latitude,
                    longitude,
                    gps_accuracy_meters AS "gpsAccuracyMeters",
                    location_source AS "locationSource",
                    location_status AS "locationStatus",
                    position_timestamp AS "positionTimestamp",
                    captured_at AS "capturedAt",
                    submitted_at AS "submittedAt",
                    image
                FROM reports
                WHERE id = %s;
            """, (report_id,))
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Report not found")

            pos_ts = row["positionTimestamp"].isoformat() if row["positionTimestamp"] else None
            cap_ts = row["capturedAt"].isoformat() if isinstance(row["capturedAt"], datetime) else str(row["capturedAt"])
            sub_ts = row["submittedAt"].isoformat() if isinstance(row["submittedAt"], datetime) else str(row["submittedAt"])

            return ReportResponse(
                id=row["id"],
                category=row["category"],
                categoryLabel=row["categoryLabel"],
                status=row["status"],
                userConfirmed=row["userConfirmed"],
                groupedCount=row["groupedCount"],
                latitude=row["latitude"],
                longitude=row["longitude"],
                gpsAccuracyMeters=row["gpsAccuracyMeters"],
                locationSource=row["locationSource"],
                locationStatus=row["locationStatus"],
                positionTimestamp=pos_ts,
                capturedAt=cap_ts,
                submittedAt=sub_ts,
                image=row["image"],
            )

@router.post("", response_model=ReportResponse, status_code=status.HTTP_201_CREATED)
def create_report(payload: ReportCreate):
    init_db()
    with get_connection() as conn:
        with conn.cursor() as cur:
            has_coords = payload.latitude is not None and payload.longitude is not None

            pos_ts_val = payload.positionTimestamp
            sub_ts_val = payload.submittedAt or datetime.utcnow().isoformat()

            query = f"""
                INSERT INTO reports (
                    id,
                    category,
                    category_label,
                    status,
                    user_confirmed,
                    grouped_count,
                    latitude,
                    longitude,
                    location,
                    gps_accuracy_meters,
                    location_source,
                    location_status,
                    position_timestamp,
                    captured_at,
                    submitted_at,
                    image,
                    updated_at
                ) VALUES (
                    %s, %s, %s, %s, %s, %s, %s, %s,
                    {'ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography' if has_coords else 'NULL'},
                    %s, %s, %s, %s, %s, %s, %s, CURRENT_TIMESTAMP
                )
                ON CONFLICT (id) DO UPDATE SET
                    category = EXCLUDED.category,
                    category_label = EXCLUDED.category_label,
                    status = EXCLUDED.status,
                    user_confirmed = EXCLUDED.user_confirmed,
                    grouped_count = EXCLUDED.grouped_count,
                    latitude = EXCLUDED.latitude,
                    longitude = EXCLUDED.longitude,
                    location = EXCLUDED.location,
                    gps_accuracy_meters = EXCLUDED.gps_accuracy_meters,
                    location_source = EXCLUDED.location_source,
                    location_status = EXCLUDED.location_status,
                    position_timestamp = EXCLUDED.position_timestamp,
                    captured_at = EXCLUDED.captured_at,
                    submitted_at = EXCLUDED.submitted_at,
                    image = EXCLUDED.image,
                    updated_at = CURRENT_TIMESTAMP
                RETURNING
                    id,
                    category,
                    category_label AS "categoryLabel",
                    status,
                    user_confirmed AS "userConfirmed",
                    grouped_count AS "groupedCount",
                    latitude,
                    longitude,
                    gps_accuracy_meters AS "gpsAccuracyMeters",
                    location_source AS "locationSource",
                    location_status AS "locationStatus",
                    position_timestamp AS "positionTimestamp",
                    captured_at AS "capturedAt",
                    submitted_at AS "submittedAt",
                    image;
            """

            params = [
                payload.id,
                payload.category,
                payload.categoryLabel,
                payload.status,
                payload.userConfirmed,
                payload.groupedCount,
                payload.latitude,
                payload.longitude,
            ]

            if has_coords:
                params.extend([payload.longitude, payload.latitude])

            params.extend([
                payload.gpsAccuracyMeters,
                payload.locationSource,
                payload.locationStatus,
                pos_ts_val,
                payload.capturedAt,
                sub_ts_val,
                payload.image,
            ])

            cur.execute(query, params)
            row = cur.fetchone()
            conn.commit()

            pos_ts = row["positionTimestamp"].isoformat() if row["positionTimestamp"] else None
            cap_ts = row["capturedAt"].isoformat() if isinstance(row["capturedAt"], datetime) else str(row["capturedAt"])
            sub_ts = row["submittedAt"].isoformat() if isinstance(row["submittedAt"], datetime) else str(row["submittedAt"])

            return ReportResponse(
                id=row["id"],
                category=row["category"],
                categoryLabel=row["categoryLabel"],
                status=row["status"],
                userConfirmed=row["userConfirmed"],
                groupedCount=row["groupedCount"],
                latitude=row["latitude"],
                longitude=row["longitude"],
                gpsAccuracyMeters=row["gpsAccuracyMeters"],
                locationSource=row["locationSource"],
                locationStatus=row["locationStatus"],
                positionTimestamp=pos_ts,
                capturedAt=cap_ts,
                submittedAt=sub_ts,
                image=row["image"],
            )
