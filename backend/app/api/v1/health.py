from fastapi import APIRouter

router = APIRouter()


@router.get("/health")
def health_check() -> dict[str, str]:
    """Health check endpoint for API v1."""
    return {"status": "ok", "service": "civiclens-backend"}
