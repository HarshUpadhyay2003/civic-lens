import { initDatabase, pool } from "../lib/db/index";
import { createOrUpdateReportInDb, getAllReportsFromDb, getReportByIdFromDb } from "../lib/db/reports";
import { Report } from "../types/report";

async function runDbTests() {
  console.log("Starting CivicLens Clean V0.3 PostgreSQL/PostGIS Integration Test...");

  // 1. Initialize schema
  await initDatabase();
  console.log("✔ Database schema & PostGIS extension initialized.");

  // 2. Insert test report
  const testReport: Report = {
    id: "REP-NODE-V03-TEST",
    category: "garbage-accumulation",
    categoryLabel: "Garbage Accumulation",
    status: "REPORTED",
    userConfirmed: true,
    groupedCount: 1,
    latitude: 26.800944,
    longitude: 82.716326,
    gpsAccuracyMeters: 3.2,
    locationSource: "device_geolocation",
    locationStatus: "SUCCESS",
    positionTimestamp: "2026-09-30T12:56:17.000Z",
    capturedAt: "2026-09-30T12:56:18.000Z",
    submittedAt: "2026-09-30T12:56:24.000Z",
    image: "data:image/jpeg;base64,sampleNodeTestImage",
  };

  const saved = await createOrUpdateReportInDb(testReport);
  console.log("✔ Report inserted into PostgreSQL:", saved.id);

  // 3. Query PostGIS location field directly
  const client = await pool.connect();
  try {
    const postgisCheck = await client.query(`
      SELECT
        ST_AsText(location::geometry) AS geom_text,
        ST_SRID(location::geometry) AS srid,
        ST_X(location::geometry) AS lon,
        ST_Y(location::geometry) AS lat,
        ST_Distance(location, ST_SetSRID(ST_MakePoint(82.716000, 26.801000), 4326)::geography) AS distance_meters
      FROM reports
      WHERE id = $1;
    `, [testReport.id]);

    const row = postgisCheck.rows[0];
    console.log("✔ PostGIS Geography Point verification:");
    console.log("   - WKT:", row.geom_text);
    console.log("   - SRID:", row.srid);
    console.log("   - Longitude:", row.lon);
    console.log("   - Latitude:", row.lat);
    console.log("   - Distance to test point (meters):", Math.round(row.distance_meters * 100) / 100);

    if (row.srid !== 4326 || row.geom_text !== "POINT(82.716326 26.800944)") {
      throw new Error("PostGIS Point validation failed!");
    }
  } finally {
    client.release();
  }

  // 4. Test fetch all
  const allReports = await getAllReportsFromDb();
  console.log(`✔ Retrieved ${allReports.length} reports from PostgreSQL.`);

  // 5. Test fetch by ID
  const fetched = await getReportByIdFromDb(testReport.id);
  if (!fetched || fetched.id !== testReport.id) {
    throw new Error("getReportByIdFromDb failed!");
  }
  console.log("✔ getReportByIdFromDb returned correct report.");

  // 6. Clean up test report to maintain clean database
  const cleanupClient = await pool.connect();
  try {
    await cleanupClient.query("DELETE FROM reports WHERE id = $1;", [testReport.id]);
    console.log("✔ Test report cleaned up from PostgreSQL.");
  } finally {
    cleanupClient.release();
  }

  await pool.end();
  console.log("ALL V0.3 POSTGRESQL / POSTGIS TESTS PASSED SUCCESSFULLY!");
}

runDbTests().catch((err) => {
  console.error("❌ DB Test Failed:", err);
  process.exit(1);
});
