from fastapi import APIRouter, Response, status
from app.core.config import get_settings
from app.core.db import check_db_and_postgis

router = APIRouter()
settings = get_settings()


@router.get("/health")
def health_check(response: Response) -> dict:
    """
    V0.4 System Health Check.
    Checks application process, PostgreSQL connectivity, and PostGIS spatial extension.
    Returns HTTP 200 when healthy, or HTTP 503 when database/PostGIS is degraded or unavailable.
    """
    db_status = check_db_and_postgis()

    is_healthy = db_status.get("connected", False) and db_status.get(
        "postgis_available", False
    )

    if not is_healthy:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return {
        "status": "ok" if is_healthy else "degraded",
        "service": "civiclens-backend",
        "environment": settings.ENVIRONMENT,
        "database": db_status,
    }
