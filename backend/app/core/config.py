import warnings
from functools import lru_cache
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    """CivicLens Clean Backend Configuration (V0.4)."""

    DATABASE_URL: str = "postgresql://civiclens:civiclens_dev_password@localhost:5432/civiclens"
    ENVIRONMENT: str = "development"  # development | staging | production

    # CORS origins: comma-separated list of trusted origins
    CORS_ORIGINS: str = (
        "http://localhost:3000,http://127.0.0.1:3000,http://localhost:8000,http://127.0.0.1:8000"
    )

    # Cryptographic Pepper for HMAC Identity & Token Hashing
    HMAC_PEPPER_V1: str | None = None

    # Session cookie configuration
    SESSION_COOKIE_NAME: str = "civiclens_session"

    # Cloudflare R2 / S3-compatible Object Storage Settings
    USE_R2_STORAGE: bool = False
    R2_ENDPOINT_URL: str | None = None
    R2_ACCESS_KEY_ID: str | None = None
    R2_SECRET_ACCESS_KEY: str | None = None
    R2_EVIDENCE_BUCKET: str = "civiclens-evidence-private"
    R2_BACKUP_BUCKET: str = "civiclens-backups-private"
    R2_REGION: str = "auto"

    # R2 Free-Tier Hard Circuit Breakers & Quota Caps
    # 8.0 GB: skip optional uncompressed training original
    R2_STORAGE_SOFT_CAP_BYTES: int = 8_000_000_000
    # 9.0 GB: hard stop below 10 GB free tier (HTTP 507)
    R2_STORAGE_HARD_CAP_BYTES: int = 9_000_000_000
    # Monthly Class A operations (PUT, POST, LIST): hard stop below 1M free tier
    R2_MAX_MONTHLY_CLASS_A: int = 850_000
    # Monthly Class B operations (GET, HEAD): hard stop below 10M free tier
    R2_MAX_MONTHLY_CLASS_B: int = 8_500_000

    # Optional Cloudflare Turnstile anti-bot verification placeholder
    TURNSTILE_SECRET_KEY: str | None = None

    model_config = SettingsConfigDict(
        env_file=BACKEND_ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        """Parses comma-separated CORS_ORIGINS into a clean list of origins."""
        origins = [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]
        # Enforce that wildcard "*" is NEVER paired with allow_credentials
        clean_origins = [o for o in origins if o != "*"]
        return clean_origins if clean_origins else ["http://localhost:3000"]

    @property
    def sqlalchemy_database_url(self) -> str:
        """Normalizes DATABASE_URL to use postgresql+psycopg:// driver for SQLAlchemy 2.x."""
        url = self.DATABASE_URL.strip()
        if url.startswith("postgres://"):
            return "postgresql+psycopg://" + url[len("postgres://") :]
        if url.startswith("postgresql://") and not url.startswith("postgresql+"):
            return "postgresql+psycopg://" + url[len("postgresql://") :]
        return url

    def get_hmac_pepper(self) -> str:
        """Returns HMAC pepper with dev fallback and production fail-fast enforcement."""
        if self.HMAC_PEPPER_V1 and self.HMAC_PEPPER_V1.strip():
            return self.HMAC_PEPPER_V1.strip()

        if self.ENVIRONMENT == "production":
            raise RuntimeError(
                "CRITICAL: HMAC_PEPPER_V1 environment variable MUST be set in production!"
            )

        warnings.warn(
            "HMAC_PEPPER_V1 is not set. Using insecure development-only fallback pepper.",
            UserWarning,
            stacklevel=2,
        )
        return "dev_fallback_pepper_not_for_production_use_only"


@lru_cache
def get_settings() -> Settings:
    """Cached settings singleton."""
    return Settings()
