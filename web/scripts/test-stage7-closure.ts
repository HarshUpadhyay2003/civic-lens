import { pool, initDatabase } from "../lib/db/index";
import { createOrUpdateReportInDb, getReportByIdFromDb } from "../lib/db/reports";
import {
  calculateHaversineDistanceMeters,
  evaluateGpsAccuracyAgainstReference,
} from "../lib/map-utils";
import {
  BenchmarkReportEntry,
  recordBenchmarkEntry,
  clearBenchmarkSession,
  generateBenchmarkSessionSummary,
} from "../lib/benchmark-session";
import { Report } from "../types/report";

async function runStage7AuditVerification() {
  console.log("================================================================================");
  console.log("CIVICLENS CLEAN v0.3 — STAGE 7 AUDIT AND CLOSURE AUTOMATED VERIFICATION SUITE");
  console.log("================================================================================");

  let passedTests = 0;
  let totalTests = 0;

  const AUDIT_TEST_IDS = [
    "REP-AUDIT-NEARBY-A",
    "REP-AUDIT-NEARBY-B",
    "REP-AUDIT-IDEMPOTENT-01",
    "REP-AUDIT-MISSING-IMG",
    "REP-AUDIT-IDB-REF",
  ];

  async function cleanupAuditReports() {
    const client = await pool.connect();
    try {
      await client.query("DELETE FROM reports WHERE id = ANY($1);", [AUDIT_TEST_IDS]);
    } finally {
      client.release();
    }
  }

  await cleanupAuditReports();

  function assert(condition: boolean, testName: string, failureDetail?: string) {
    totalTests++;
    if (!condition) {
      console.error(`❌ FAIL: ${testName}`);
      if (failureDetail) console.error(`   Detail: ${failureDetail}`);
      throw new Error(`Test failed: ${testName}`);
    }
    passedTests++;
    console.log(`✔ PASS: ${testName}`);
  }

  // --------------------------------------------------------------------------------
  // GAP 1: GPS Accuracy Validation vs Ground Truth Reference Coordinates
  // --------------------------------------------------------------------------------
  console.log("\n[1] GPS Accuracy Validation Against Independently Established Reference");

  // Reference Benchmark Monument: India Gate Central Plaza (Survey Point)
  const REF_MONUMENT = { latitude: 28.612912, longitude: 77.229510 };

  // Case A: Device reported location ~13.5m away with reported confidence radius of 20.0m
  const reportedPointA = { latitude: 28.613010, longitude: 77.229580 };
  const evalA = evaluateGpsAccuracyAgainstReference({
    reportedLatitude: reportedPointA.latitude,
    reportedLongitude: reportedPointA.longitude,
    deviceReportedAccuracyMeters: 20.0,
    referenceLatitude: REF_MONUMENT.latitude,
    referenceLongitude: REF_MONUMENT.longitude,
  });

  assert(
    evalA.measuredErrorMeters > 10 && evalA.measuredErrorMeters < 20,
    "Calculates physical ground-truth displacement error accurately",
    `Measured error: ${evalA.measuredErrorMeters}m`
  );
  assert(
    evalA.isWithinReportedConfidenceRadius === true,
    "Identifies measured error within device-reported confidence radius (Case A)"
  );
  assert(
    evalA.deviceReportedAccuracyMeters === 20.0,
    "Preserves distinct device-reported confidence radius (OS/chip estimate)"
  );

  // Case B: Device reported location ~13.5m away but claims overly optimistic 5.0m accuracy
  const evalB = evaluateGpsAccuracyAgainstReference({
    reportedLatitude: reportedPointA.latitude,
    reportedLongitude: reportedPointA.longitude,
    deviceReportedAccuracyMeters: 5.0,
    referenceLatitude: REF_MONUMENT.latitude,
    referenceLongitude: REF_MONUMENT.longitude,
  });

  assert(
    evalB.isWithinReportedConfidenceRadius === false,
    "Correctly detects when physical error exceeds device-reported confidence radius (Case B)",
    evalB.evaluationNotes
  );

  // --------------------------------------------------------------------------------
  // GAP 2: Coordinate Distance Calculation & Distinct Nearby Coordinates
  // --------------------------------------------------------------------------------
  console.log("\n[2] Geodesic Distance Calculation & Distinct Nearby Coordinate Preservation");

  await initDatabase();
  const dbClient = await pool.connect();

  try {
    // Coordinate Pair: ~35 meters apart
    const p1 = { lat: 28.632850, lon: 77.219500 };
    const p2 = { lat: 28.633100, lon: 77.219700 };

    const haversineDist = calculateHaversineDistanceMeters(p1.lat, p1.lon, p2.lat, p2.lon);

    const postgisRes = await dbClient.query(`
      SELECT ST_Distance(
        ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
        ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography
      ) AS postgis_distance;
    `, [p1.lon, p1.lat, p2.lon, p2.lat]);

    const postgisDist = parseFloat(postgisRes.rows[0].postgis_distance);
    const diffMeters = Math.abs(haversineDist - postgisDist);
    const percentDiff = (diffMeters / postgisDist) * 100;

    assert(
      percentDiff < 0.5,
      "Haversine spherical distance matches PostGIS ellipsoidal WGS84 distance within 0.5%",
      `Haversine: ${haversineDist}m, PostGIS: ${postgisDist.toFixed(2)}m, Diff: ${diffMeters.toFixed(3)}m (${percentDiff.toFixed(2)}%)`
    );

    // Test distinct nearby reports preservation (~12 meters apart)
    const reportNearby1: Report = {
      id: "REP-AUDIT-NEARBY-A",
      category: "overflowing-bin",
      categoryLabel: "Overflowing Bin",
      status: "REPORTED",
      userConfirmed: true,
      groupedCount: 1,
      latitude: 28.620000,
      longitude: 77.210000,
      gpsAccuracyMeters: 3.5,
      locationSource: "device_geolocation",
      locationStatus: "SUCCESS",
      positionTimestamp: "2026-10-11T12:00:00.000Z",
      capturedAt: "2026-10-11T12:00:02.000Z",
      submittedAt: "2026-10-11T12:00:05.000Z",
      image: "idb:photo-nearby-a",
    };

    const reportNearby2: Report = {
      id: "REP-AUDIT-NEARBY-B",
      category: "overflowing-bin",
      categoryLabel: "Overflowing Bin",
      status: "REPORTED",
      userConfirmed: true,
      groupedCount: 1,
      latitude: 28.620100, // ~11.1 meters north
      longitude: 77.210000,
      gpsAccuracyMeters: 3.8,
      locationSource: "device_geolocation",
      locationStatus: "SUCCESS",
      positionTimestamp: "2026-10-11T12:01:00.000Z",
      capturedAt: "2026-10-11T12:01:02.000Z",
      submittedAt: "2026-10-11T12:01:05.000Z",
      image: "idb:photo-nearby-b",
    };

    await createOrUpdateReportInDb(reportNearby1);
    await createOrUpdateReportInDb(reportNearby2);

    const rA = await getReportByIdFromDb(reportNearby1.id);
    const rB = await getReportByIdFromDb(reportNearby2.id);

    assert(
      rA !== null && rB !== null,
      "Both distinct nearby reports persisted without overwriting"
    );
    assert(
      rA!.latitude === 28.620000 && rB!.latitude === 28.620100,
      "Distinct coordinates preserved with full 6-decimal-place precision"
    );

    const distCheck = await dbClient.query(`
      SELECT ST_Distance(r1.location, r2.location) AS distance
      FROM reports r1, reports r2
      WHERE r1.id = $1 AND r2.id = $2;
    `, [reportNearby1.id, reportNearby2.id]);

    const physicalSeparation = parseFloat(distCheck.rows[0].distance);
    assert(
      physicalSeparation > 10.0 && physicalSeparation < 12.5,
      "PostGIS computes exact physical separation between distinct nearby locations (~11.1m)",
      `Separation: ${physicalSeparation}m`
    );
  } finally {
    dbClient.release();
  }

  // --------------------------------------------------------------------------------
  // GAP 3: Benchmark Calculation Correctness & Boundary Analysis
  // --------------------------------------------------------------------------------
  console.log("\n[3] Benchmark Calculation Correctness & Statistical Summaries");

  clearBenchmarkSession();

  const mockWifiEntry: BenchmarkReportEntry = {
    reportId: "REP-BENCH-WIFI-01",
    networkMode: "WIFI_HTTP",
    timestamp: new Date().toISOString(),
    originalSizeKb: 3200,
    originalWidth: 4032,
    originalHeight: 3024,
    optimizedSizeKb: 350,
    optimizedWidth: 1280,
    optimizedHeight: 960,
    compressionProfile: "BALANCED_1280",
    compressionRatio: 9.14,
    optimizationMs: 120,
    postRoundTripMs: 250,
    responseDownloadMs: 2,
    localPersistenceMs: 15,
    uiUpdateMs: 20,
    totalClientLatencyMs: 407,
    requestBodyReadMs: 80,
    jsonParseMs: 5,
    imageExtractionMs: 1,
    validationMs: 1,
    dbConnectionAcquireMs: 2,
    dbQueryExecMs: 22,
    serverProcessingMs: 111,
    estTransportMs: 139, // 250 - 111
    serverContributionPct: 44.4,
    transportContributionPct: 55.6,
  };

  const mockNgrokEntry: BenchmarkReportEntry = {
    reportId: "REP-BENCH-NGROK-01",
    networkMode: "NGROK_HTTPS",
    timestamp: new Date().toISOString(),
    originalSizeKb: 3200,
    originalWidth: 4032,
    originalHeight: 3024,
    optimizedSizeKb: 350,
    optimizedWidth: 1280,
    optimizedHeight: 960,
    compressionProfile: "BALANCED_1280",
    compressionRatio: 9.14,
    optimizationMs: 125,
    postRoundTripMs: 850,
    responseDownloadMs: 15,
    localPersistenceMs: 16,
    uiUpdateMs: 22,
    totalClientLatencyMs: 1028,
    requestBodyReadMs: 320,
    jsonParseMs: 5,
    imageExtractionMs: 1,
    validationMs: 1,
    dbConnectionAcquireMs: 2,
    dbQueryExecMs: 24,
    serverProcessingMs: 353,
    estTransportMs: 497, // 850 - 353
    serverContributionPct: 41.5,
    transportContributionPct: 58.5,
  };

  recordBenchmarkEntry(mockWifiEntry);
  recordBenchmarkEntry(mockNgrokEntry);

  const summary = generateBenchmarkSessionSummary();

  assert(
    summary.wifiStats !== null && summary.ngrokStats !== null,
    "Computes statistical group summaries for both network profiles"
  );
  assert(
    summary.wifiStats!.avgPostMs === 250 && summary.ngrokStats!.avgPostMs === 850,
    "Preserves monotonic POST round-trip averages per group"
  );
  assert(
    summary.ngrokVsWifiOverheadMs === 600,
    "Computes exact comparative round-trip overhead difference (850 - 250 = 600ms)"
  );
  assert(
    summary.ngrokVsWifiOverheadPct === 240,
    "Computes exact overhead percentage change (240%)"
  );
  assert(
    summary.endToEndDiffMs === 621,
    "Distinguishes client end-to-end difference (1028 - 407 = 621ms) from POST RTT overhead"
  );
  assert(
    summary.largestBottleneck.includes("Network Transport / Tunnel Transit"),
    "Correctly attributes primary bottleneck to network transport & buffering"
  );

  // --------------------------------------------------------------------------------
  // GAP 4: Idempotent Retries, Metadata Preservation & Missing Images
  // --------------------------------------------------------------------------------
  console.log("\n[4] Automated Regression: Idempotent Retries, Metadata & Image Fallback");

  const testReportId = "REP-AUDIT-IDEMPOTENT-01";
  const initialReport: Report = {
    id: testReportId,
    category: "open-dumping",
    categoryLabel: "Open Dumping",
    status: "REPORTED",
    userConfirmed: true,
    groupedCount: 1,
    latitude: 28.535517,
    longitude: 77.391029,
    gpsAccuracyMeters: 4.8,
    locationSource: "device_geolocation",
    locationStatus: "SUCCESS",
    positionTimestamp: "2026-10-11T09:00:00.000Z",
    capturedAt: "2026-10-11T09:00:03.000Z",
    submittedAt: "2026-10-11T09:00:08.000Z",
    image: "idb:photo-dumping-01",
  };

  // 1. Initial insert
  await createOrUpdateReportInDb(initialReport);
  const firstSaved = await getReportByIdFromDb(testReportId);
  assert(firstSaved !== null, "Initial report persisted successfully");

  // Count reports before retry
  const countBeforeRes = await pool.query("SELECT COUNT(*) FROM reports WHERE id = $1;", [testReportId]);
  assert(parseInt(countBeforeRes.rows[0].count) === 1, "Single record exists in database");

  // 2. Idempotent Retry with updated status
  const retryReport: Report = {
    ...initialReport,
    status: "VALIDATED",
    categoryLabel: "Open Dumping (Verified by Civic Patrol)",
  };

  await createOrUpdateReportInDb(retryReport);

  // Verify count remains exactly 1 (no duplicate rows created)
  const countAfterRes = await pool.query("SELECT COUNT(*) FROM reports WHERE id = $1;", [testReportId]);
  assert(
    parseInt(countAfterRes.rows[0].count) === 1,
    "Idempotent re-submission does not produce duplicate rows (count remains 1)"
  );

  // Verify metadata preservation
  const updatedReport = await getReportByIdFromDb(testReportId);
  assert(updatedReport!.status === "VALIDATED", "Status updated successfully on retry");
  assert(
    updatedReport!.categoryLabel === "Open Dumping (Verified by Civic Patrol)",
    "Category label updated on retry"
  );
  assert(
    updatedReport!.latitude === 28.535517 && updatedReport!.longitude === 77.391029,
    "Coordinates strictly preserved across idempotent update"
  );
  assert(
    updatedReport!.gpsAccuracyMeters === 4.8,
    "GPS accuracy estimate strictly preserved across idempotent update"
  );
  assert(
    updatedReport!.locationSource === "device_geolocation" && updatedReport!.locationStatus === "SUCCESS",
    "Location source and status preserved across update"
  );
  assert(
    new Date(updatedReport!.positionTimestamp!).toISOString() === "2026-10-11T09:00:00.000Z",
    "positionTimestamp preserved across update"
  );
  assert(
    new Date(updatedReport!.capturedAt).toISOString() === "2026-10-11T09:00:03.000Z",
    "capturedAt preserved across update"
  );

  // 3. Invalid / Missing Image Reference Handling
  const missingImgReportId = "REP-AUDIT-MISSING-IMG";
  const missingImgReport: Report = {
    id: missingImgReportId,
    category: "dirty-public-area",
    categoryLabel: "Dirty Public Area",
    status: "REPORTED",
    userConfirmed: true,
    groupedCount: 1,
    latitude: 28.500000,
    longitude: 77.200000,
    gpsAccuracyMeters: 6.0,
    locationSource: "device_geolocation",
    locationStatus: "SUCCESS",
    positionTimestamp: "2026-10-11T09:30:00.000Z",
    capturedAt: "2026-10-11T09:30:02.000Z",
    submittedAt: "2026-10-11T09:30:05.000Z",
    image: "", // Empty image reference
  };

  await createOrUpdateReportInDb(missingImgReport);
  const fetchedMissingImg = await getReportByIdFromDb(missingImgReportId);
  assert(
    fetchedMissingImg !== null && fetchedMissingImg.image === "",
    "Empty image reference handled safely without database error"
  );

  const idbRefReportId = "REP-AUDIT-IDB-REF";
  const idbRefReport: Report = {
    ...missingImgReport,
    id: idbRefReportId,
    image: "idb:non-existent-device-key-9999",
  };

  await createOrUpdateReportInDb(idbRefReport);
  const fetchedIdbRef = await getReportByIdFromDb(idbRefReportId);
  assert(
    fetchedIdbRef !== null && fetchedIdbRef.image === "idb:non-existent-device-key-9999",
    "idb: image pointer reference stored and retrieved safely"
  );

  console.log("\n================================================================================");
  console.log(`ALL STAGE 7 AUTOMATED VERIFICATION CHECKS PASSED: ${passedTests}/${totalTests}`);
  console.log("================================================================================");

  await cleanupAuditReports();
  await pool.end();
}

runStage7AuditVerification().catch((err) => {
  console.error("Stage 7 Audit Verification Failed:", err);
  process.exit(1);
});
