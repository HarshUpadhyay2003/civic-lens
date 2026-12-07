import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy import (
    String,
    Boolean,
    Float,
    Integer,
    Text,
    DateTime,
    ForeignKey,
    Index,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from geoalchemy2 import Geography
from app.core.db import Base


class Report(Base):
    __tablename__ = "reports"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    citizen_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("citizens.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    category_label: Mapped[str] = mapped_column(String(128), nullable=False)
    operational_status: Mapped[str] = mapped_column(
        String(32), default="reported", nullable=False, index=True
    )
    moderation_state: Mapped[str] = mapped_column(
        String(32), default="pending_review", nullable=False, index=True
    )
    publication_state: Mapped[str] = mapped_column(
        String(32), default="not_published", nullable=False, index=True
    )

    # PostGIS Geographies
    exact_location = mapped_column(
        Geography(geometry_type="POINT", srid=4326, spatial_index=False), nullable=False
    )
    generalized_location = mapped_column(
        Geography(geometry_type="POINT", srid=4326, spatial_index=False), nullable=True
    )

    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    gps_accuracy_meters: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    location_source: Mapped[str] = mapped_column(
        String(64), default="device_geolocation", nullable=False
    )
    location_status: Mapped[str] = mapped_column(
        String(64), default="SUCCESS", nullable=False
    )
    position_timestamp: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    captured_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )
    user_confirmed: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    consent_notice_version: Mapped[str] = mapped_column(
        String(32), default="v1.0", server_default="v1.0", nullable=False
    )
    consent_accepted_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relationships
    media: Mapped[list["ReportMedia"]] = relationship(
        "ReportMedia", back_populates="report", cascade="all, delete-orphan"
    )
    status_history: Mapped[list["ReportStatusHistory"]] = relationship(
        "ReportStatusHistory", back_populates="report", cascade="all, delete-orphan"
    )

    __table_args__ = (
        Index("idx_reports_exact_location", exact_location, postgresql_using="gist"),
        Index(
            "idx_reports_generalized_location",
            generalized_location,
            postgresql_using="gist",
        ),
    )


class PublicReference(Base):
    __tablename__ = "public_references"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    public_token: Mapped[str] = mapped_column(
        String(64), unique=True, index=True, nullable=False
    )
    entity_type: Mapped[str] = mapped_column(String(32), nullable=False)  # 'report', 'incident'
    entity_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class ReportStatusHistory(Base):
    __tablename__ = "report_status_history"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    report_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("reports.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    from_status: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    to_status: Mapped[str] = mapped_column(String(32), nullable=False)
    changed_by_type: Mapped[str] = mapped_column(
        String(32), nullable=False
    )  # 'citizen', 'staff', 'system', 'moderation'
    changed_by_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    reason: Mapped[Optional[str]] = mapped_column(String(256), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )

    report: Mapped["Report"] = relationship("Report", back_populates="status_history")


class ReportMedia(Base):
    __tablename__ = "report_media"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    report_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("reports.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    storage_backend: Mapped[str] = mapped_column(
        String(32), default="inline_base64", nullable=False
    )  # 'inline_base64', 'r2', 'local'
    media_role: Mapped[str] = mapped_column(
        String(32), default="display_compressed", nullable=False
    )  # 'display_compressed', 'training_original'
    media_type: Mapped[str] = mapped_column(
        String(64), default="image/jpeg", nullable=False
    )
    object_key: Mapped[Optional[str]] = mapped_column(String(256), nullable=True)
    public_url: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    inline_data: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    size_bytes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    sha256_hash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    report: Mapped["Report"] = relationship("Report", back_populates="media")
