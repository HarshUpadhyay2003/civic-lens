from fastapi import APIRouter
from app.api.v1.health import router as health_router
from app.api.v1.reports import router as reports_router

api_v1_router = APIRouter(prefix="/v1")
api_v1_router.include_router(health_router, tags=["health"])
api_v1_router.include_router(reports_router, tags=["reports"])
