# Backend Architecture (`backend/`)

## Tech Stack

- **Framework**: FastAPI (Python 3.13)
- **Validation**: Pydantic v2 & Pydantic-Settings
- **Server**: Uvicorn
- **Testing**: Pytest & HTTPX

## Layered Architecture

- `app/api/v1/`: HTTP endpoints and router composition.
- `app/core/`: Configuration, security utilities, and global middleware.
- `app/models/`: Internal domain entities and ORM schemas.
- `app/schemas/`: Pydantic request/response validation schemas.
- `app/services/`: Business logic and orchestration.
- `app/repositories/`: Data access layer interfacing PostgreSQL/Supabase.
