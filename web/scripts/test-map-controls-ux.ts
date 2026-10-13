import { pool, initDatabase } from "../lib/db/index";
import { createOrUpdateReportInDb } from "../lib/db/reports";
import { isValidCoordinate } from "../lib/google-maps-loader";
import { getStoredReportsWithImages } from "../lib/report-store";
import { Report } from "../types/report";

async function runMapControlsAndUxValidation() {
  console.log("================================================================================");
  console.log("CIVICLENS CLEAN — FUNCTIONAL MAP CONTROLS & MOBILE UX VALIDATION SUITE");
  console.log("================================================================================");

  let passed = 0;
  let total = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    total++;
    if (!condition) {
      console.error(`❌ FAIL: ${testName}`);
      if (detail) console.error(`   Detail: ${detail}`);
      throw new Error(`Assertion failed: ${testName}`);
    }
    passed++;
    console.log(`✔ PASS: ${testName}`);
  }

  await initDatabase();

  const TEST_REPORT_IDS: string[] = [];

  async function cleanup() {
    if (TEST_REPORT_IDS.length > 0) {
      const client = await pool.connect();
      try {
        await client.query("DELETE FROM reports WHERE id = ANY($1);", [TEST_REPORT_IDS]);
      } finally {
        client.release();
      }
    }
  }

  try {
    // -------------------------------------------------------------------------
    // TEST 1: Zero Reports State
    // -------------------------------------------------------------------------
    console.log("\n[1] Zero Reports Initial State");
    const countCheck = await pool.query("SELECT COUNT(*) FROM reports;");
    const initialDbCount = parseInt(countCheck.rows[0].count, 10);
    assert(initialDbCount === 0, `Database starts empty (count = ${initialDbCount})`);

    const initialReports = await getStoredReportsWithImages();
    assert(Array.isArray(initialReports) && initialReports.length === 0, "Initial reports array is empty");

    const mappedInitial = initialReports.filter(
      (r) => isValidCoordinate(r.latitude, r.longitude) && r.latitude !== null && r.longitude !== null
    );
    assert(mappedInitial.length === 0, "Mapped count is 0 when reports array is empty");
    assert(initialReports.length === 0, "All reports count is 0 when reports array is empty");

    // -------------------------------------------------------------------------
    // TEST 2: Mathematical Coordinate Boundary Validation
    // -------------------------------------------------------------------------
    console.log("\n[2] Strict Coordinate Validation & Edge Cases");
    assert(isValidCoordinate(23.2156, 72.6369), "Validates Gandhinagar coords (23.2156, 72.6369)");
    assert(isValidCoordinate(90, 180), "Validates north/east boundary (+90, +180)");
    assert(isValidCoordinate(-90, -180), "Validates south/west boundary (-90, -180)");
    assert(isValidCoordinate(0.0001, 0.0001), "Validates non-zero close to zero coords");

    assert(!isValidCoordinate(90.0001, 72.0), "Rejects latitude > 90");
    assert(!isValidCoordinate(-90.0001, 72.0), "Rejects latitude < -90");
    assert(!isValidCoordinate(23.0, 180.0001), "Rejects longitude > 180");
    assert(!isValidCoordinate(23.0, -180.0001), "Rejects longitude < -180");
    assert(!isValidCoordinate(NaN, 72.0), "Rejects NaN latitude");
    assert(!isValidCoordinate(23.0, NaN), "Rejects NaN longitude");
    assert(!isValidCoordinate(null, null), "Rejects null coordinates");
    assert(!isValidCoordinate(undefined, undefined), "Rejects undefined coordinates");
    assert(!isValidCoordinate(0, 0), "Rejects Null Island (0, 0) placeholder");

    // -------------------------------------------------------------------------
    // TEST 3: Report Without Coordinates (Unmapped Report)
    // -------------------------------------------------------------------------
    console.log("\n[3] Adding Unmapped Report (No Coordinates)");
    const unmappedId = `REP-TEST-UNMAPPED-${Date.now()}`;
    TEST_REPORT_IDS.push(unmappedId);

    const unmappedReport: Report = {
      id: unmappedId,
      category: "missed-collection",
      categoryLabel: "Missed Collection",
      status: "REPORTED",
      userConfirmed: true,
      groupedCount: 1,
      latitude: null,
      longitude: null,
      gpsAccuracyMeters: null,
      locationSource: "manual_pin",
      locationStatus: "UNAVAILABLE",
      positionTimestamp: null,
      capturedAt: new Date().toISOString(),
      submittedAt: new Date().toISOString(),
      image: "data:image/jpeg;base64,unmappedSampleImage",
    };

    await createOrUpdateReportInDb(unmappedReport);

    const step2Reports = await getStoredReportsWithImages();
    assert(step2Reports.length === 1, `Total reports count increments to 1 (got ${step2Reports.length})`);

    const step2Mapped = step2Reports.filter(
      (r) => isValidCoordinate(r.latitude, r.longitude) && r.latitude !== null && r.longitude !== null
    );
    assert(step2Mapped.length === 0, `Mapped count remains 0 because report has null coordinates`);

    const step2Unmapped = step2Reports.filter(
      (r) => !isValidCoordinate(r.latitude, r.longitude) || r.latitude === null || r.longitude === null
    );
    assert(step2Unmapped.length === 1, `Unmapped count is 1 for unmapped report`);
    assert(step2Unmapped[0].id === unmappedId, `Identifies correct unmapped report ID`);

    // -------------------------------------------------------------------------
    // TEST 4: Adding Coordinate-Valid Report (Mapped Report 1)
    // -------------------------------------------------------------------------
    console.log("\n[4] Adding First Coordinate-Valid Report");
    const mapped1Id = `REP-TEST-MAPPED-1-${Date.now()}`;
    TEST_REPORT_IDS.push(mapped1Id);

    const mappedReport1: Report = {
      id: mapped1Id,
      category: "garbage-accumulation",
      categoryLabel: "Garbage Accumulation",
      status: "REPORTED",
      userConfirmed: true,
      groupedCount: 1,
      latitude: 23.215635,
      longitude: 72.636941,
      gpsAccuracyMeters: 4.5,
      locationSource: "device_geolocation",
      locationStatus: "SUCCESS",
      positionTimestamp: new Date().toISOString(),
      capturedAt: new Date().toISOString(),
      submittedAt: new Date().toISOString(),
      image: "data:image/jpeg;base64,mappedSampleImage1",
    };

    await createOrUpdateReportInDb(mappedReport1);

    const step3Reports = await getStoredReportsWithImages();
    assert(step3Reports.length === 2, `Total reports count is 2 (1 unmapped + 1 mapped)`);

    const step3Mapped = step3Reports.filter(
      (r) => isValidCoordinate(r.latitude, r.longitude) && r.latitude !== null && r.longitude !== null
    );
    assert(step3Mapped.length === 1, `Mapped count is now 1`);
    assert(step3Mapped[0].id === mapped1Id, `Mapped report ID is ${mapped1Id}`);

    // -------------------------------------------------------------------------
    // TEST 5: Adding Second Coordinate-Valid Report (Mapped Report 2)
    // -------------------------------------------------------------------------
    console.log("\n[5] Adding Second Coordinate-Valid Report");
    const mapped2Id = `REP-TEST-MAPPED-2-${Date.now()}`;
    TEST_REPORT_IDS.push(mapped2Id);

    const mappedReport2: Report = {
      id: mapped2Id,
      category: "overflowing-bin",
      categoryLabel: "Overflowing Bin",
      status: "REPORTED",
      userConfirmed: true,
      groupedCount: 1,
      latitude: 23.220100,
      longitude: 72.640200,
      gpsAccuracyMeters: 3.2,
      locationSource: "device_geolocation",
      locationStatus: "SUCCESS",
      positionTimestamp: new Date().toISOString(),
      capturedAt: new Date().toISOString(),
      submittedAt: new Date().toISOString(),
      image: "data:image/jpeg;base64,mappedSampleImage2",
    };

    await createOrUpdateReportInDb(mappedReport2);

    const step4Reports = await getStoredReportsWithImages();
    assert(step4Reports.length === 3, `Total reports count is 3`);

    const step4Mapped = step4Reports.filter(
      (r) => isValidCoordinate(r.latitude, r.longitude) && r.latitude !== null && r.longitude !== null
    );
    assert(step4Mapped.length === 2, `Mapped count is 2`);

    const step4Unmapped = step4Reports.filter(
      (r) => !isValidCoordinate(r.latitude, r.longitude) || r.latitude === null || r.longitude === null
    );
    assert(step4Unmapped.length === 1, `Unmapped count remains 1`);

    // Verify filter sets
    // "All reports" set contains all 3
    assert(step4Reports.map((r) => r.id).includes(unmappedId), "All reports includes unmapped report");
    assert(step4Reports.map((r) => r.id).includes(mapped1Id), "All reports includes mapped report 1");
    assert(step4Reports.map((r) => r.id).includes(mapped2Id), "All reports includes mapped report 2");

    // "Mapped" set contains only the 2 plottable reports
    assert(step4Mapped.map((r) => r.id).includes(mapped1Id), "Mapped set includes mapped report 1");
    assert(step4Mapped.map((r) => r.id).includes(mapped2Id), "Mapped set includes mapped report 2");
    assert(!step4Mapped.map((r) => r.id).includes(unmappedId), "Mapped set excludes unmapped report");

    // -------------------------------------------------------------------------
    // TEST 6: Cleanup & Database Reset Verification
    // -------------------------------------------------------------------------
    console.log("\n[6] Teardown & Final Database Integrity Check");
    await cleanup();

    const finalReports = await getStoredReportsWithImages();
    assert(finalReports.length === 0, `Database reports table returned to 0 after test cleanup`);

    const finalMapped = finalReports.filter(
      (r) => isValidCoordinate(r.latitude, r.longitude) && r.latitude !== null && r.longitude !== null
    );
    assert(finalMapped.length === 0, `Final mapped count is 0`);

    console.log("\n================================================================================");
    console.log(`ALL MAP CONTROLS & UX VALIDATION TESTS PASSED: ${passed}/${total}`);
    console.log("================================================================================");
  } finally {
    await cleanup();
    await pool.end();
  }
}

runMapControlsAndUxValidation().catch((err) => {
  console.error("Map controls validation failed:", err);
  process.exit(1);
});
