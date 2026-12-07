from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import get_settings
from app.api.v1.router import api_v1_router

settings = get_settings()

app = FastAPI(
    title="CivicLens Clean Backend",
    description="Cleanliness incident intelligence and resolution verification platform API (V0.4)",
    version="0.4.0",
)

# Explicit CORS Origins Enforcement (Never wildcard '*' with allow_credentials=True)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/health")
def root_health() -> dict[str, str]:
    """Root process liveness health endpoint."""
    return {
        "status": "ok",
        "service": "civiclens-backend",
        "environment": settings.ENVIRONMENT,
    }


app.include_router(api_v1_router, prefix="/api")
