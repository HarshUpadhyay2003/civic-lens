-- Enable PostGIS spatial extension
CREATE EXTENSION IF NOT EXISTS postgis;

-- Reports table for CivicLens Clean V0.3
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

-- Spatial GIST index for location (enables future 10m/20m/50m/100m spatial queries, clustering & distance calculations)
CREATE INDEX IF NOT EXISTS idx_reports_location ON reports USING GIST (location);

-- Secondary performance indexes
CREATE INDEX IF NOT EXISTS idx_reports_submitted_at ON reports (submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_category ON reports (category);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports (status);
