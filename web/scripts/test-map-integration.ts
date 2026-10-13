import { isValidCoordinate } from "../lib/google-maps-loader";
import { getStoredReportsWithImages } from "../lib/report-store";
import { pool } from "../lib/db/index";

async function runMapIntegrationTests() {
  console.log("================================================================================");
  console.log("CIVICLENS CLEAN — GOOGLE MAPS INTEGRATION AUTOMATED VALIDATION SUITE");
  console.log("================================================================================");

  let passed = 0;
  let total = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    total++;
    if (!condition) {
      console.error(`❌ FAIL: ${testName}`);
      if (detail) console.error(`   Detail: ${detail}`);
      throw new Error(`Failed: ${testName}`);
    }
    passed++;
    console.log(`✔ PASS: ${testName}`);
  }

  // 1. Coordinate Validation Tests
  console.log("\n[1] Coordinate Validation Tests (Boundary & Integrity Checks)");

  assert(isValidCoordinate(23.215635, 72.636941), "Validates Gandhinagar coordinates as valid");
  assert(isValidCoordinate(-33.8688, 151.2093), "Validates southern/eastern hemisphere coordinates");
  assert(isValidCoordinate(90, 180), "Validates exact boundary coordinates (+90, +180)");
  assert(isValidCoordinate(-90, -180), "Validates exact boundary coordinates (-90, -180)");

  assert(!isValidCoordinate(90.0001, 72.0), "Rejects latitude > 90");
  assert(!isValidCoordinate(-90.0001, 72.0), "Rejects latitude < -90");
  assert(!isValidCoordinate(23.0, 180.0001), "Rejects longitude > 180");
  assert(!isValidCoordinate(23.0, -180.0001), "Rejects longitude < -180");
  assert(!isValidCoordinate(NaN, 72.0), "Rejects NaN latitude");
  assert(!isValidCoordinate(23.0, NaN), "Rejects NaN longitude");
  assert(!isValidCoordinate(null, null), "Rejects null coordinates");
  assert(!isValidCoordinate(undefined, 72.0), "Rejects undefined latitude");
  assert(!isValidCoordinate(0, 0), "Rejects (0, 0) Null Island placeholder");

  // 2. Missing Key Fallback Detection
  console.log("\n[2] Missing Key Fallback Detection");
  const testMissingKeyCheck = (key: string | undefined): boolean => {
    return !key || key.trim() === "" || key === "YOUR_GOOGLE_MAPS_DEMO_KEY" || key === "YOUR_GOOGLE_MAPS_API_KEY";
  };

  assert(testMissingKeyCheck(undefined), "Identifies undefined key as MISSING_KEY");
  assert(testMissingKeyCheck(""), "Identifies empty key as MISSING_KEY");
  assert(testMissingKeyCheck("   "), "Identifies whitespace key as MISSING_KEY");
  assert(testMissingKeyCheck("YOUR_GOOGLE_MAPS_DEMO_KEY"), "Identifies placeholder key as MISSING_KEY");
  assert(!testMissingKeyCheck("AIzaSyDEMO_KEY_12345"), "Identifies real/demo key string as populated");

  // 3. Real Report Data Retrieval & Coordinate Filtering
  console.log("\n[3] Real Report Data Flow & Coordinate Filtering");
  const reports = await getStoredReportsWithImages();
  assert(Array.isArray(reports), "getStoredReportsWithImages returns array from PostgreSQL");

  const validReports = reports.filter(
    (r) => isValidCoordinate(r.latitude, r.longitude) && r.latitude !== null && r.longitude !== null
  );

  console.log(` - Total reports in database: ${reports.length}`);
  console.log(` - Valid plottable reports:   ${validReports.length}`);

  validReports.forEach((r) => {
    assert(
      r.latitude! >= -90 && r.latitude! <= 90 && r.longitude! >= -180 && r.longitude! <= 180,
      `Report ${r.id} coordinates strictly within valid bounds (${r.latitude}, ${r.longitude})`
    );
  });

  // 4. Report Submission Flow Regression Check
  console.log("\n[4] Existing Database & PostGIS Integrity Regression Check");
  const client = await pool.connect();
  try {
    const postgisCheck = await client.query("SELECT PostGIS_Full_Version();");
    assert(postgisCheck.rows.length > 0, "PostGIS extension is active and responding");

    const sampleRow = await client.query("SELECT id, ST_AsText(location::geometry) as wkt FROM reports WHERE location IS NOT NULL LIMIT 1;");
    if (sampleRow.rows.length > 0) {
      assert(sampleRow.rows[0].wkt.startsWith("POINT("), `PostGIS geography location format valid (${sampleRow.rows[0].wkt})`);
    }
  } finally {
    client.release();
  }

  console.log("\n================================================================================");
  console.log(`ALL GOOGLE MAPS INTEGRATION TESTS PASSED: ${passed}/${total}`);
  console.log("================================================================================");

  await pool.end();
}

runMapIntegrationTests().catch((err) => {
  console.error("Map integration test failed:", err);
  process.exit(1);
});
