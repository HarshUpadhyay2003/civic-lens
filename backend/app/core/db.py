import logging
from typing import Generator, Any, Dict
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, Session, DeclarativeBase
from app.core.config import get_settings

logger = logging.getLogger(__name__)

settings = get_settings()

# SQLAlchemy 2.x Engine with connection pooling and fast connect timeout for offline health checks
engine = create_engine(
    settings.sqlalchemy_database_url,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
    future=True,
    connect_args={"connect_timeout": 3},
)

SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
    future=True,
)


class Base(DeclarativeBase):
    """Base declarative class for all SQLAlchemy 2.x models."""
    pass


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding an isolated SQLAlchemy database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_db_and_postgis() -> Dict[str, Any]:
    """
    Verifies database connectivity and PostGIS extension presence.
    Returns status dictionary for health check endpoints.
    """
    try:
        with engine.connect() as conn:
            # 1. Basic query check
            conn.execute(text("SELECT 1;"))

            # 2. PostGIS version check
            result = conn.execute(text("SELECT PostGIS_Version();")).scalar()
            return {
                "connected": True,
                "postgis_available": bool(result),
                "postgis_version": str(result) if result else None,
            }
    except Exception as exc:
        logger.warning("Database or PostGIS health check failed: %s", exc)
        return {
            "connected": False,
            "postgis_available": False,
            "error": str(exc),
        }
