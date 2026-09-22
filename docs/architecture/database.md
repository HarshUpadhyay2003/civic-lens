# Database Strategy (`docs/architecture/database.md`)

## System of Record

- **Database**: PostgreSQL (via Supabase)
- **Geospatial Engine**: PostGIS extension
- **Vector Search Engine**: `pgvector` (Planned for V1 duplicate detection)

## Key Entities (Planned V0 Data Model)

- `incidents`: Core cleanliness reports (location, status, image URL, severity, timestamps).
- `incident_verifications`: Before/after resolution verification data.
- `audit_logs`: Audit trail for status changes and operator actions.
