import io
from pathlib import Path
import pytest
from alembic.config import Config
from alembic import command
from app.core.config import get_settings


def test_alembic_config_escapes_percent_in_database_url():
    """
    Verify that escaping '%' as '%%' prevents ValueError: invalid interpolation syntax
    when DATABASE_URL contains URL-encoded percent characters like %40 (@) or %23 (#).
    """
    raw_url = "postgresql+psycopg://user:p%40ss%23word%251@localhost:5432/civiclens"
    escaped_url = raw_url.replace("%", "%%")

    ini_path = Path(__file__).resolve().parent.parent / "alembic.ini"
    cfg = Config(str(ini_path))

    # Without escape, Alembic's ConfigParser raises ValueError on interpolation
    with pytest.raises(ValueError, match="invalid interpolation syntax"):
        cfg.set_main_option("sqlalchemy.url", raw_url)
        cfg.get_main_option("sqlalchemy.url")

    # With escape, ConfigParser recovers the exact original unescaped URL without error
    cfg.set_main_option("sqlalchemy.url", escaped_url)
    resolved_url = cfg.get_main_option("sqlalchemy.url")
    assert resolved_url == raw_url


def test_alembic_env_offline_migration_with_percent_encoded_url(monkeypatch, capsys):
    """
    Verify that alembic/env.py executes without raising ValueError when DATABASE_URL
    contains percent-encoded characters (%40, %23, etc.) during offline migration.
    """
    test_db_url = "postgresql://civiclens_user:secr%40t%23p%25ss@localhost:5432/civiclens_db"
    monkeypatch.setenv("DATABASE_URL", test_db_url)
    get_settings.cache_clear()

    ini_path = Path(__file__).resolve().parent.parent / "alembic.ini"
    cfg = Config(str(ini_path))

    try:
        # Running offline migration (sql=True) executes alembic/env.py without live DB connection
        command.upgrade(cfg, "head", sql=True)
        captured = capsys.readouterr()
        assert "CREATE TABLE" in captured.out or "alembic_version" in captured.out
    finally:
        get_settings.cache_clear()


def test_alembic_spatial_indexes_no_duplicates(capsys):
    """
    Verify that alembic migration DDL does not emit duplicate GiST spatial indexes
    for exact_location, generalized_location, or incidents.location.
    """
    ini_path = Path(__file__).resolve().parent.parent / "alembic.ini"
    cfg = Config(str(ini_path))

    command.upgrade(cfg, "head", sql=True)
    captured = capsys.readouterr()
    sql = captured.out

    # Ensure each GiST spatial index is created exactly once in the generated DDL
    assert sql.count("idx_reports_exact_location") == 1, "idx_reports_exact_location must be defined exactly once"
    assert sql.count("idx_reports_generalized_location") == 1, "idx_reports_generalized_location must be defined exactly once"
    assert sql.count("idx_incidents_location") == 1, "idx_incidents_location must be defined exactly once"
