import { Pool } from "pg";
import fs from "fs";
import path from "path";

const DEFAULT_DATABASE_URL =
  "postgresql://civiclens:civiclens_dev_password@localhost:5432/civiclens";

const connectionString =
  process.env.DATABASE_URL || DEFAULT_DATABASE_URL;

declare global {
  var _pgPool: Pool | undefined;
}

let pool: Pool;

if (process.env.NODE_ENV === "production") {
  pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
} else {
  if (!global._pgPool) {
    global._pgPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });
  }
  pool = global._pgPool;
}

export { pool };

let initialized = false;

/**
 * Ensures PostGIS extension, reports table, spatial index, and secondary indexes exist.
 * Safe to execute multiple times (idempotent).
 */
export async function initDatabase(): Promise<void> {
  if (initialized) return;

  const client = await pool.connect();
  try {
    const migrationPath = path.join(
      process.cwd(),
      "lib",
      "db",
      "migrations",
      "001_initial_schema.sql"
    );
    let sqlContent: string;

    if (fs.existsSync(migrationPath)) {
      sqlContent = fs.readFileSync(migrationPath, "utf-8");
    } else {
      // Inline fallback migration SQL
      sqlContent = `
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
      `;
    }

    await client.query(sqlContent);
    initialized = true;
  } catch (error) {
    console.error("Database initialization failed:", error);
    throw error;
  } finally {
    client.release();
  }
}
