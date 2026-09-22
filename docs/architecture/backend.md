# Backend Architecture (`backend/`)

## Tech Stack

- **Framework**: FastAPI (Python 3.13)
- **Validation**: Pydantic v2 & Pydantic-Settings
- **Geospatial Engine**: PostGIS (via Supabase)
- **Server**: Uvicorn
- **Testing**: Pytest & HTTPX

## Layered Architecture

- `app/api/v1/`: HTTP endpoints and router composition (`/health`, `/incidents`, `/admin`).
- `app/core/`: Configuration, security utilities, and global middleware.
- `app/models/`: Internal domain entities and ORM schemas (`Incident`, `Report`, `AdministrativeArea`).
- `app/schemas/`: Pydantic request/response validation schemas.
- `app/services/`: Business logic, geospatial lookup, and multi-signal candidate matching:
  - `incident_matching.py`: Server-side multi-signal candidate matching logic:
    ```python
    find_candidate_incidents(report: ReportSchema) -> list[CandidateMatch]
    calculate_match_features(report: ReportSchema, incident: Incident) -> MatchFeatures
    calculate_match_score(features: MatchFeatures) -> float
    ```
  - `spatial_lookup.py`: PostGIS boundary lookup for Ward/Block assignment.
- `app/repositories/`: Data access layer interfacing PostgreSQL/PostGIS.
