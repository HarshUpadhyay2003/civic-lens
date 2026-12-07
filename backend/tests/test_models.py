from app.core.db import Base
import app.models  # noqa: F401


def test_all_14_tables_registered():
    """Verify that all 14 target tables from the V0.4 frozen architecture are defined in SQLAlchemy metadata."""
    expected_tables = {
        "citizens",
        "citizen_identities",
        "sessions",
        "reports",
        "public_references",
        "incidents",
        "incident_reports",
        "report_status_history",
        "incident_status_history",
        "report_media",
        "consents",
        "staff_users",
        "audit_events",
        "rate_limit_events",
    }

    registered_tables = set(Base.metadata.tables.keys())
    for table_name in expected_tables:
        assert (
            table_name in registered_tables
        ), f"Missing expected table {table_name} in Base.metadata"

    assert len(expected_tables) == 14


def test_report_model_fields():
    """Verify the V0.4 Report model columns, defaults and geography definitions."""
    reports_table = Base.metadata.tables["reports"]

    assert "id" in reports_table.c
    assert "citizen_id" in reports_table.c
    assert reports_table.c.citizen_id.nullable is True

    assert "operational_status" in reports_table.c
    assert "moderation_state" in reports_table.c
    assert "publication_state" in reports_table.c

    assert "exact_location" in reports_table.c
    assert "generalized_location" in reports_table.c
    assert reports_table.c.exact_location.nullable is False
    assert reports_table.c.generalized_location.nullable is True


def test_incident_model_fields():
    """Verify the V0.4 Incident model columns and spatial geometry."""
    incidents_table = Base.metadata.tables["incidents"]

    assert "id" in incidents_table.c
    assert "location" in incidents_table.c
    assert "category" in incidents_table.c
    assert "operational_status" in incidents_table.c
    assert "severity" in incidents_table.c
