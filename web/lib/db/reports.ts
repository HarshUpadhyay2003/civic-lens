import { pool, initDatabase } from "./index";
import { Report } from "@/types/report";

export interface DbTimingResult {
  report: Report;
  dbInitCheckMs: number;
  dbConnectionAcquireMs: number;
  dbQueryExecMs: number;
  dbInsertMs: number;
}

export async function createReportInDb(report: Report): Promise<Report & { _dbTiming?: { dbInitCheckMs: number; dbConnectionAcquireMs: number; dbQueryExecMs: number; dbInsertMs: number } }> {
  const t0 = performance.now();
  await initDatabase();
  const t1 = performance.now();
  const dbInitCheckMs = Math.round((t1 - t0) * 100) / 100;

  const client = await pool.connect();
  const t2 = performance.now();
  const dbConnectionAcquireMs = Math.round((t2 - t1) * 100) / 100;

  let dbQueryExecMs = 0;

  try {
    const hasCoords = report.latitude != null && report.longitude != null;

    const query = `
      INSERT INTO reports (
        id,
        category,
        category_label,
        status,
        user_confirmed,
        grouped_count,
        latitude,
        longitude,
        location,
        gps_accuracy_meters,
        location_source,
        location_status,
        position_timestamp,
        captured_at,
        submitted_at,
        image,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8,
        ${hasCoords ? "ST_SetSRID(ST_MakePoint($8, $7), 4326)::geography" : "NULL"},
        $9, $10, $11, $12, $13, $14, $15, CURRENT_TIMESTAMP
      )
      RETURNING
        id,
        category,
        category_label AS "categoryLabel",
        status,
        user_confirmed AS "userConfirmed",
        grouped_count AS "groupedCount",
        latitude,
        longitude,
        gps_accuracy_meters AS "gpsAccuracyMeters",
        location_source AS "locationSource",
        location_status AS "locationStatus",
        position_timestamp AS "positionTimestamp",
        captured_at AS "capturedAt",
        submitted_at AS "submittedAt",
        image;
    `;

    const values = [
      report.id,
      report.category,
      report.categoryLabel,
      report.status || "REPORTED",
      report.userConfirmed ?? true,
      report.groupedCount ?? 1,
      report.latitude,
      report.longitude,
      report.gpsAccuracyMeters,
      report.locationSource || "device_geolocation",
      report.locationStatus || "SUCCESS",
      report.positionTimestamp ? new Date(report.positionTimestamp).toISOString() : null,
      new Date(report.capturedAt).toISOString(),
      new Date(report.submittedAt || Date.now()).toISOString(),
      report.image,
    ];

    const tQueryStart = performance.now();
    const result = await client.query(query, values);
    const tQueryEnd = performance.now();
    dbQueryExecMs = Math.round((tQueryEnd - tQueryStart) * 100) / 100;

    const row = result.rows[0];

    const tEnd = performance.now();
    const dbInsertMs = Math.round((tEnd - t0) * 100) / 100;

    return {
      ...row,
      positionTimestamp: row.positionTimestamp ? new Date(row.positionTimestamp).toISOString() : null,
      capturedAt: new Date(row.capturedAt).toISOString(),
      submittedAt: new Date(row.submittedAt).toISOString(),
      _dbTiming: {
        dbInitCheckMs,
        dbConnectionAcquireMs,
        dbQueryExecMs,
        dbInsertMs,
      },
    };
  } finally {
    client.release();
  }
}

export async function createOrUpdateReportInDb(report: Report): Promise<Report & { _dbTiming?: { dbInitCheckMs: number; dbConnectionAcquireMs: number; dbQueryExecMs: number; dbInsertMs: number } }> {
  const t0 = performance.now();
  await initDatabase();
  const t1 = performance.now();
  const dbInitCheckMs = Math.round((t1 - t0) * 100) / 100;

  const client = await pool.connect();
  const t2 = performance.now();
  const dbConnectionAcquireMs = Math.round((t2 - t1) * 100) / 100;

  let dbQueryExecMs = 0;

  try {
    const hasCoords = report.latitude != null && report.longitude != null;

    const query = `
      INSERT INTO reports (
        id,
        category,
        category_label,
        status,
        user_confirmed,
        grouped_count,
        latitude,
        longitude,
        location,
        gps_accuracy_meters,
        location_source,
        location_status,
        position_timestamp,
        captured_at,
        submitted_at,
        image,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8,
        ${hasCoords ? "ST_SetSRID(ST_MakePoint($8, $7), 4326)::geography" : "NULL"},
        $9, $10, $11, $12, $13, $14, $15, CURRENT_TIMESTAMP
      )
      ON CONFLICT (id) DO UPDATE SET
        category = EXCLUDED.category,
        category_label = EXCLUDED.category_label,
        status = EXCLUDED.status,
        user_confirmed = EXCLUDED.user_confirmed,
        grouped_count = EXCLUDED.grouped_count,
        latitude = EXCLUDED.latitude,
        longitude = EXCLUDED.longitude,
        location = EXCLUDED.location,
        gps_accuracy_meters = EXCLUDED.gps_accuracy_meters,
        location_source = EXCLUDED.location_source,
        location_status = EXCLUDED.location_status,
        position_timestamp = EXCLUDED.position_timestamp,
        captured_at = EXCLUDED.captured_at,
        submitted_at = EXCLUDED.submitted_at,
        image = EXCLUDED.image,
        updated_at = CURRENT_TIMESTAMP
      RETURNING
        id,
        category,
        category_label AS "categoryLabel",
        status,
        user_confirmed AS "userConfirmed",
        grouped_count AS "groupedCount",
        latitude,
        longitude,
        gps_accuracy_meters AS "gpsAccuracyMeters",
        location_source AS "locationSource",
        location_status AS "locationStatus",
        position_timestamp AS "positionTimestamp",
        captured_at AS "capturedAt",
        submitted_at AS "submittedAt",
        image;
    `;

    const values = [
      report.id,
      report.category,
      report.categoryLabel,
      report.status || "REPORTED",
      report.userConfirmed ?? true,
      report.groupedCount ?? 1,
      report.latitude,
      report.longitude,
      report.gpsAccuracyMeters,
      report.locationSource || "device_geolocation",
      report.locationStatus || "SUCCESS",
      report.positionTimestamp ? new Date(report.positionTimestamp).toISOString() : null,
      new Date(report.capturedAt).toISOString(),
      new Date(report.submittedAt || Date.now()).toISOString(),
      report.image,
    ];

    const tQueryStart = performance.now();
    const result = await client.query(query, values);
    const tQueryEnd = performance.now();
    dbQueryExecMs = Math.round((tQueryEnd - tQueryStart) * 100) / 100;

    const row = result.rows[0];

    const tEnd = performance.now();
    const dbInsertMs = Math.round((tEnd - t0) * 100) / 100;

    return {
      ...row,
      positionTimestamp: row.positionTimestamp ? new Date(row.positionTimestamp).toISOString() : null,
      capturedAt: new Date(row.capturedAt).toISOString(),
      submittedAt: new Date(row.submittedAt).toISOString(),
      _dbTiming: {
        dbInitCheckMs,
        dbConnectionAcquireMs,
        dbQueryExecMs,
        dbInsertMs,
      },
    };
  } finally {
    client.release();
  }
}

export async function getAllReportsFromDb(): Promise<Report[]> {
  await initDatabase();

  const client = await pool.connect();
  try {
    const query = `
      SELECT
        id,
        category,
        category_label AS "categoryLabel",
        status,
        user_confirmed AS "userConfirmed",
        grouped_count AS "groupedCount",
        latitude,
        longitude,
        gps_accuracy_meters AS "gpsAccuracyMeters",
        location_source AS "locationSource",
        location_status AS "locationStatus",
        position_timestamp AS "positionTimestamp",
        captured_at AS "capturedAt",
        submitted_at AS "submittedAt",
        image
      FROM reports
      ORDER BY submitted_at DESC;
    `;

    const result = await client.query(query);

    return result.rows.map((row) => ({
      ...row,
      positionTimestamp: row.positionTimestamp ? new Date(row.positionTimestamp).toISOString() : null,
      capturedAt: new Date(row.capturedAt).toISOString(),
      submittedAt: new Date(row.submittedAt).toISOString(),
    }));
  } finally {
    client.release();
  }
}

export async function getReportByIdFromDb(id: string): Promise<Report | null> {
  await initDatabase();

  const client = await pool.connect();
  try {
    const query = `
      SELECT
        id,
        category,
        category_label AS "categoryLabel",
        status,
        user_confirmed AS "userConfirmed",
        grouped_count AS "groupedCount",
        latitude,
        longitude,
        gps_accuracy_meters AS "gpsAccuracyMeters",
        location_source AS "locationSource",
        location_status AS "locationStatus",
        position_timestamp AS "positionTimestamp",
        captured_at AS "capturedAt",
        submitted_at AS "submittedAt",
        image
      FROM reports
      WHERE id = $1;
    `;

    const result = await client.query(query, [id]);
    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      ...row,
      positionTimestamp: row.positionTimestamp ? new Date(row.positionTimestamp).toISOString() : null,
      capturedAt: new Date(row.capturedAt).toISOString(),
      submittedAt: new Date(row.submittedAt).toISOString(),
    };
  } finally {
    client.release();
  }
}
