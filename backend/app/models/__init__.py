"""
SQLAlchemy 2.x ORM models for all 14 CivicLens Clean V0.4 tables.
"""
from app.models.citizen import (
    Citizen,
    CitizenIdentity,
    SessionModel,
    Consent,
)
from app.models.report import (
    Report,
    PublicReference,
    ReportStatusHistory,
    ReportMedia,
)
from app.models.incident import (
    Incident,
    IncidentReport,
    IncidentStatusHistory,
)
from app.models.admin import (
    StaffUser,
    AuditEvent,
    RateLimitEvent,
)

__all__ = [
    # 1. Citizen & Identity Domain
    "Citizen",
    "CitizenIdentity",
    "SessionModel",
    "Consent",
    # 2. Reports & Evidence Domain
    "Report",
    "PublicReference",
    "ReportStatusHistory",
    "ReportMedia",
    # 3. Incidents & Consolidation Domain
    "Incident",
    "IncidentReport",
    "IncidentStatusHistory",
    # 4. Staff, Audit & Protection Domain
    "StaffUser",
    "AuditEvent",
    "RateLimitEvent",
]
