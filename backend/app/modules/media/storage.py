import base64
import hashlib
import io
import logging
from typing import Optional, Tuple
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

import boto3
from botocore.config import Config

from app.core.config import get_settings
from app.models.report import ReportMedia
from app.modules.rate_limits.quota import (
    get_total_storage_bytes,
    get_monthly_class_a_count,
    increment_monthly_class_a,
    get_monthly_class_b_count,
    increment_monthly_class_b,
)

logger = logging.getLogger(__name__)
settings = get_settings()

# Local in-memory mock storage dictionary for offline test environments
_local_mock_store: dict[str, bytes] = {}


def _get_s3_client():
    return boto3.client(
        "s3",
        endpoint_url=settings.R2_ENDPOINT_URL,
        aws_access_key_id=settings.R2_ACCESS_KEY_ID,
        aws_secret_access_key=settings.R2_SECRET_ACCESS_KEY,
        region_name=settings.R2_REGION,
        config=Config(signature_version="s3v4"),
    )


def parse_image_payload(raw_image: str | bytes) -> Tuple[bytes, str, str]:
    """
    Parses either raw bytes or data:image/* data URL.
    Returns (image_bytes, mime_type, file_extension).
    """
    if isinstance(raw_image, bytes):
        return raw_image, "image/jpeg", "jpg"

    raw_str = raw_image.strip()
    if raw_str.startswith("data:") and ";base64," in raw_str:
        header, b64_data = raw_str.split(";base64,", 1)
        mime_type = header[len("data:") :].strip() or "image/jpeg"
        ext = "jpg"
        if "png" in mime_type:
            ext = "png"
        elif "webp" in mime_type:
            ext = "webp"
        elif "jpeg" in mime_type or "jpg" in mime_type:
            ext = "jpg"
        img_bytes = base64.b64decode(b64_data)
        return img_bytes, mime_type, ext

    # If it's a raw base64 string without data prefix
    try:
        img_bytes = base64.b64decode(raw_str)
        return img_bytes, "image/jpeg", "jpg"
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image payload: must be valid base64 or data:image/* URL.",
        )


class MediaStorageService:
    """R2 Storage Service with Hard Free-Tier Circuit Breakers and Offline Adapter."""

    @staticmethod
    def is_storage_soft_cap_reached(db: Session) -> bool:
        """Returns True if storage exceeds configured soft cap (skip optional training images)."""
        current_bytes = get_total_storage_bytes(db)
        return current_bytes >= settings.R2_STORAGE_SOFT_CAP_BYTES

    @staticmethod
    def upload_evidence(
        db: Session,
        report_id: str,
        image_input: str | bytes,
        media_role: str = "display_compressed",
        is_primary: bool = True,
    ) -> ReportMedia:
        """
        Uploads evidence with hard quota circuit breaker checks.
        Enforces environment-configured hard storage cap and Class A monthly operation limits.
        """
        img_bytes, mime_type, ext = parse_image_payload(image_input)
        byte_size = len(img_bytes)
        sha256_checksum = hashlib.sha256(img_bytes).hexdigest()

        # 1. Hard Storage Quota Check (Hard cap)
        current_total_bytes = get_total_storage_bytes(db)
        if current_total_bytes + byte_size >= settings.R2_STORAGE_HARD_CAP_BYTES:
            logger.error(
                "R2 storage hard cap reached: %d bytes (limit: %d). Rejecting upload.",
                current_total_bytes + byte_size,
                settings.R2_STORAGE_HARD_CAP_BYTES,
            )
            raise HTTPException(
                status_code=status.HTTP_507_INSUFFICIENT_STORAGE,
                detail=f"R2 storage hard quota reached ({settings.R2_STORAGE_HARD_CAP_BYTES} bytes). Upload blocked to prevent billing overages.",
            )

        # 2. Monthly Class A (PutObject) Quota Check
        current_class_a = get_monthly_class_a_count(db)
        if current_class_a >= settings.R2_MAX_MONTHLY_CLASS_A:
            logger.error(
                "R2 Class A monthly operation quota reached: %d (limit: %d). Rejecting upload.",
                current_class_a,
                settings.R2_MAX_MONTHLY_CLASS_A,
            )
            raise HTTPException(
                status_code=status.HTTP_507_INSUFFICIENT_STORAGE,
                detail=f"R2 Class A monthly operation quota reached ({settings.R2_MAX_MONTHLY_CLASS_A:,}). Upload blocked to prevent billing overages.",
            )

        object_key = f"reports/{report_id}/{media_role}_{sha256_checksum[:16]}.{ext}"

        # 3. Store payload via R2 or local mock adapter
        storage_backend = "r2" if settings.USE_R2_STORAGE else "local_mock"
        inline_data_val = None

        if settings.USE_R2_STORAGE:
            try:
                s3 = _get_s3_client()
                s3.put_object(
                    Bucket=settings.R2_EVIDENCE_BUCKET,
                    Key=object_key,
                    Body=img_bytes,
                    ContentType=mime_type,
                    Metadata={"sha256": sha256_checksum, "report_id": report_id},
                )
            except Exception as exc:
                logger.error("Failed to upload object to R2: %s", exc)
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"Failed to persist image to cloud storage: {str(exc)}",
                )
        else:
            # Offline / Local test mock storage
            _local_mock_store[object_key] = img_bytes
            # Also keep inline data url for local backward compatibility
            if isinstance(image_input, str) and image_input.startswith("data:"):
                inline_data_val = image_input

        # 4. Increment Class A counter
        increment_monthly_class_a(db, 1)

        # 5. Persist record in report_media table
        media_record = ReportMedia(
            report_id=report_id,
            storage_backend=storage_backend,
            media_role=media_role,
            media_type=mime_type,
            object_key=object_key,
            public_url=f"/api/v1/reports/{report_id}/image",
            inline_data=inline_data_val,
            size_bytes=byte_size,
            sha256_hash=sha256_checksum,
            is_primary=is_primary,
        )
        db.add(media_record)
        db.flush()
        return media_record

    @staticmethod
    def get_media_content(db: Session, media: ReportMedia) -> Tuple[bytes, str]:
        """
        Reads evidence image with Class B quota guard.
        Enforces environment-configured monthly Class B hard circuit breaker.
        """
        # 1. Monthly Class B Quota Check
        current_class_b = get_monthly_class_b_count(db)
        if current_class_b >= settings.R2_MAX_MONTHLY_CLASS_B:
            logger.error(
                "R2 Class B monthly operation quota reached: %d (limit: %d). Rejecting read.",
                current_class_b,
                settings.R2_MAX_MONTHLY_CLASS_B,
            )
            raise HTTPException(
                status_code=status.HTTP_507_INSUFFICIENT_STORAGE,
                detail=f"R2 Class B monthly operation quota reached ({settings.R2_MAX_MONTHLY_CLASS_B:,}). Read blocked to prevent billing overages.",
            )

        # 2. Increment Class B counter
        increment_monthly_class_b(db, 1)

        # 3. Retrieve bytes
        if media.storage_backend == "r2":
            try:
                s3 = _get_s3_client()
                response = s3.get_object(
                    Bucket=settings.R2_EVIDENCE_BUCKET,
                    Key=media.object_key,
                )
                data = response["Body"].read()
                return data, media.media_type
            except Exception as exc:
                logger.error("Failed to read object from R2: %s", exc)
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"Failed to read image from cloud storage: {str(exc)}",
                )

        # Fallback to local mock or inline data
        if media.object_key in _local_mock_store:
            return _local_mock_store[media.object_key], media.media_type

        if media.inline_data:
            img_bytes, mime_type, _ = parse_image_payload(media.inline_data)
            return img_bytes, mime_type

        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Media content not found for report.",
        )


def reset_mock_storage() -> None:
    """Resets local mock storage for tests."""
    _local_mock_store.clear()
