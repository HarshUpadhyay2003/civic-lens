from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1.router import api_v1_router

app = FastAPI(
    title="CivicLens Clean Backend",
    description="Cleanliness incident intelligence and resolution verification platform API",
    version="0.1.0",
)

# CORS Middleware Baseline
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Restricted via environment configuration in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def root_health() -> dict[str, str]:
    """Root health endpoint for service monitoring."""
    return {"status": "ok", "service": "civiclens-backend"}


app.include_router(api_v1_router, prefix="/api")
