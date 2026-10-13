import os
import psycopg
from psycopg.rows import dict_row

DEFAULT_DATABASE_URL = "postgresql://civiclens:civiclens_dev_password@localhost:5432/civiclens"

def get_db_url() -> str:
    return os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL)

def get_connection():
    """Returns a direct psycopg connection with dict_row factory."""
    return psycopg.connect(get_db_url(), row_factory=dict_row)

def init_db():
    """Initializes PostGIS extension, reports table, spatial index, and secondary indexes."""
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                CREATE EXTENSION IF NOT EXISTS postgis;

                CREATE TABLE IF NOT EXISTS reports (
                    id VARCHAR(64) PRIMARY KEY,
                    category VARCHAR(64) NOT NULL,
                    category_label VARCHAR(128) NOT NULL,
                    status VARCHAR(32) NOT NULL DEFAULT 'REPORTED',
                    user_confirmed BOOLEAN NOT NULL DEFAULT TRUE,
                    grouped_count INT NOT NULL DEFAULT 1,
                    latitude DOUBLE PRECISION,
                    longitude DOUBLE PRECISION,
                    location GEOGRAPHY(POINT, 4326),
                    gps_accuracy_meters DOUBLE PRECISION,
                    location_source VARCHAR(64) NOT NULL DEFAULT 'device_geolocation',
                    location_status VARCHAR(64) NOT NULL DEFAULT 'SUCCESS',
                    position_timestamp TIMESTAMPTZ,
                    captured_at TIMESTAMPTZ NOT NULL,
                    submitted_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    image TEXT NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
                );

                CREATE INDEX IF NOT EXISTS idx_reports_location ON reports USING GIST (location);
                CREATE INDEX IF NOT EXISTS idx_reports_submitted_at ON reports (submitted_at DESC);
                CREATE INDEX IF NOT EXISTS idx_reports_category ON reports (category);
                CREATE INDEX IF NOT EXISTS idx_reports_status ON reports (status);
            """)
            conn.commit()
