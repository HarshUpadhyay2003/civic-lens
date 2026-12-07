import pytest
from app.core.config import Settings


def test_default_settings():
    """Verify default development configuration settings."""
    settings = Settings()
    assert settings.ENVIRONMENT == "development"
    assert "postgresql+psycopg://" in settings.sqlalchemy_database_url
    assert "http://localhost:3000" in settings.cors_origins_list
    assert "*" not in settings.cors_origins_list


def test_cors_origins_parsing():
    """Verify comma-separated origins are parsed and wildcard '*' is rejected."""
    settings = Settings(
        CORS_ORIGINS="http://localhost:3000, https://civiclens.app, *"
    )
    origins = settings.cors_origins_list
    assert "http://localhost:3000" in origins
    assert "https://civiclens.app" in origins
    assert "*" not in origins


def test_hmac_pepper_dev_warning():
    """Verify that omitting HMAC_PEPPER in development issues a warning and uses fallback."""
    settings = Settings(ENVIRONMENT="development", HMAC_PEPPER_V1=None)
    with pytest.warns(UserWarning, match="insecure development-only fallback"):
        pepper = settings.get_hmac_pepper()
        assert pepper == "dev_fallback_pepper_not_for_production_use_only"


def test_hmac_pepper_production_fail_fast():
    """Verify that omitting HMAC_PEPPER in production raises RuntimeError."""
    settings = Settings(ENVIRONMENT="production", HMAC_PEPPER_V1=None)
    with pytest.raises(RuntimeError, match="CRITICAL: HMAC_PEPPER_V1"):
        settings.get_hmac_pepper()


def test_hmac_pepper_configured():
    """Verify configured pepper is returned without warnings."""
    settings = Settings(
        ENVIRONMENT="production", HMAC_PEPPER_V1="super_secret_pepper_value"
    )
    assert settings.get_hmac_pepper() == "super_secret_pepper_value"
