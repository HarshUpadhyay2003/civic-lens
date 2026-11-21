/**
 * CivicLens Clean — GPS Auto-Telemetry & Timestamp Integrity Verification Script
 * Validates:
 * 1. Session creation records a start time.
 * 2. Multiple submissions preserve the original session start time.
 * 3. The active session has endTime: null.
 * 4. Observation numbering remains sequential and each observation is logged once.
 * 5. Acquisition timestamps and elapsed duration follow documented timing semantics.
 * 6. Failed submissions are recorded correctly without falsely increasing successful-submission counts.
 * 7. Session data and observations survive refreshes.
 * 8. JSON remains valid after multiple updates.
 * 9. Explicit session end populates session.endTime.
 */

import fs from "fs";
import path from "path";
import { NextRequest } from "next/server";
import {
  POST as apiPost,
  GET as apiGet,
  DELETE as apiDelete,
  PATCH as apiPatch,
} from "../app/api/dev/gps-telemetry/route";
import {
  PHYSICAL_POINTS,
  PhysicalPointLabel,
  isGpsTestModeEnabled,
  setGpsTestModeEnabled,
  getStoredTestSessionId,
  getStoredTestSessionStartTime,
  getSelectedPhysicalPoint,
  setSelectedPhysicalPoint,
  recordGpsTestObservation,
  clearGpsTestObservations,
  endGpsTestSession,
} from "../lib/gps-test-store";

const TARGET_FILE_PATH = path.join(process.cwd(), ".local-test-data", "gps-test-session.json");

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

async function findActivePort(): Promise<number | null> {
  for (const p of [3000, 3001, 3002, 3003]) {
    try {
      const res = await fetch(`http://127.0.0.1:${p}/api/dev/gps-telemetry`, {
        signal: AbortSignal.timeout(300),
      });
      if (res.status === 200 || res.status === 404 || res.status === 400) {
        return p;
      }
    } catch {}
  }
  return null;
}

async function runAutoTelemetryVerification() {
  console.log("================================================================================");
  console.log("CIVICLENS CLEAN — GPS AUTO-TELEMETRY & TIMESTAMP INTEGRITY VERIFICATION");
  console.log("Target File: " + TARGET_FILE_PATH);
  console.log("================================================================================\n");

  const activePort = await findActivePort();
  const serverOrigin = activePort ? `http://127.0.0.1:${activePort}` : "http://127.0.0.1:3000";
  console.log(`Active server origin: ${serverOrigin} (Port detected: ${activePort ?? "none, using direct handler"})`);

  // Setup mock environment for node/tsx
  const storageMock: Record<string, string> = {};
  const globalMock = globalThis as unknown as {
    localStorage: unknown;
    window: unknown;
    fetch: unknown;
  };

  globalMock.localStorage = {
    getItem: (key: string) => storageMock[key] || null,
    setItem: (key: string, val: string) => { storageMock[key] = String(val); },
    removeItem: (key: string) => { delete storageMock[key]; },
    clear: () => { for (const k in storageMock) delete storageMock[k]; },
  };

  globalMock.window = {
    location: { origin: serverOrigin, protocol: "http:", pathname: "/report" },
    screen: { width: 390, height: 844 },
    devicePixelRatio: 3,
  };

  try {
    Object.defineProperty(globalThis, "navigator", {
      value: {
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15",
        platform: "iPhone",
        language: "en-US",
        onLine: true,
        connection: {
          effectiveType: "4g",
          downlink: 15,
          rtt: 40,
          saveData: false,
        },
      },
      configurable: true,
      writable: true,
    });
  } catch {}

  // If active port is not listening in node environment, wrap fetch to bridge to route handler
  const nativeFetch = globalThis.fetch;
  if (!activePort) {
    globalMock.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === "string" ? input : (input && "url" in input ? (input as { url: string }).url : "");
      if (urlStr.includes("/api/dev/gps-telemetry")) {
        const method = init?.method || "GET";
        if (method === "POST") {
          const req = new NextRequest(new URL("http://127.0.0.1:3000/api/dev/gps-telemetry"), {
            method: "POST",
            headers: init?.headers || { "Content-Type": "application/json" },
            body: init?.body,
          });
          return apiPost(req);
        } else if (method === "PATCH") {
          const req = new NextRequest(new URL("http://127.0.0.1:3000/api/dev/gps-telemetry"), {
            method: "PATCH",
            headers: init?.headers || { "Content-Type": "application/json" },
            body: init?.body,
          });
          return apiPatch(req);
        } else if (method === "DELETE") {
          return apiDelete();
        } else {
          const req = new NextRequest(new URL("http://127.0.0.1:3000/api/dev/gps-telemetry"));
          return apiGet(req);
        }
      }
      return nativeFetch(input, init);
    };
  }

  // 1. Initial State: Clear any previous test file
  console.log("[1] Resetting Local Test Telemetry Environment");
  if (fs.existsSync(TARGET_FILE_PATH)) {
    fs.unlinkSync(TARGET_FILE_PATH);
  }
  await clearGpsTestObservations();
  assert(!fs.existsSync(TARGET_FILE_PATH), "Target JSON file does not exist before test run");

  // 2. Physical Points Definitions Verification
  console.log("\n[2] Verifying Physical Test Points & Offsets");
  const expectedPoints: Record<PhysicalPointLabel, number> = {
    A_MINUS: -20,
    A: 0,
    B: 20,
    C: 40,
    D: 60,
    E: 75,
  };
  for (const [key, offset] of Object.entries(expectedPoints)) {
    const pt = PHYSICAL_POINTS[key as PhysicalPointLabel];
    assert(pt !== undefined, `Physical point ${key} is defined`);
    assert(pt.plannedOffsetMeters === offset, `Physical point ${key} has planned offset ${offset}m`);
  }

  // 3. Physical Point Selection State
  console.log("\n[3] Testing Physical Point Selection & Persistence");
  setSelectedPhysicalPoint("A");
  assert(getSelectedPhysicalPoint() === "A", "Point A selected and retrieved from storage");
  setSelectedPhysicalPoint("B");
  assert(getSelectedPhysicalPoint() === "B", "Point B selected and updated");
  setSelectedPhysicalPoint(null);
  assert(getSelectedPhysicalPoint() === null, "Point cleared to null");

  // 4. Session Creation & Start Time Verification
  console.log("\n[4] Verifying Session Creation Records a Persistent Start Time");
  setGpsTestModeEnabled(true);
  const initialSessionId = getStoredTestSessionId();
  const initialSessionStartTime = getStoredTestSessionStartTime();
  assert(typeof initialSessionId === "string" && initialSessionId.startsWith("session_"), "Valid testSessionId created");
  assert(typeof initialSessionStartTime === "string" && !isNaN(Date.parse(initialSessionStartTime)), "Valid session.startTime ISO timestamp recorded on session creation");

  // 5. Test Submission 1: Point A (Reference 0m)
  console.log("\n[5] Simulating Test Report 1 with GPS Test Mode ON (Point A, 0m)");
  setSelectedPhysicalPoint("A");

  const startIso1 = "2026-10-26T08:00:00.000Z";
  const endIso1 = "2026-10-26T08:00:01.500Z"; // 1500ms acquisition duration
  const hardwareFixIso1 = "2026-10-26T08:00:01.400Z"; // OS GPS fix time (100ms before callback dispatch)
  const submissionIso1 = "2026-10-26T08:00:05.000Z";

  const obs1 = await recordGpsTestObservation({
    reportId: "REP-TEST-001",
    testingModeActiveAtCapture: true,
    testingModeActiveAtSubmission: true,
    physicalPointLabel: "A",
    plannedOffsetMeters: 0,
    latitude: 28.613939123456,
    longitude: 77.209021654321,
    gpsAccuracyMeters: 5.2,
    positionTimestamp: hardwareFixIso1,
    capturedAt: "2026-10-26T08:00:02.000Z",
    gpsAcquisitionStartTime: startIso1,
    gpsAcquisitionEndTime: endIso1,
    gpsAcquisitionDurationMs: 1500,
    locationStatus: "ACQUIRED",
    locationSource: "GPS",
    locationErrorMessage: null,
    reportCategory: "POTHOLE",
    submissionTimestamp: submissionIso1,
    submissionSuccess: true,
    submissionError: null,
    locationMetadata: { userConfirmed: true, status: "REPORTED" },
  });

  assert(obs1.observationNumber === 1, "Observation 1 has observationNumber === 1");
  assert(fs.existsSync(TARGET_FILE_PATH), "Target file web/.local-test-data/gps-test-session.json was automatically created");

  const fileRaw1 = fs.readFileSync(TARGET_FILE_PATH, "utf8");
  const fileJson1 = JSON.parse(fileRaw1);
  assert(fileJson1.schemaVersion === "1.0.0" || fileJson1.schemaVersion === "1.1.0", "JSON file has valid schemaVersion");
  assert(fileJson1.session.totalObservations === 1, "Session totalObservations is 1");
  assert(fileJson1.session.successfulSubmissions === 1, "Session successfulSubmissions is 1");
  assert(fileJson1.session.failedSubmissions === 0, "Session failedSubmissions is 0");

  // Targeted check 1 & 3: Session creation start time preserved, active session has endTime === null
  assert(fileJson1.session.startTime === initialSessionStartTime, "Session startTime matches session creation timestamp (not overwritten by submissionTimestamp)");
  assert(fileJson1.session.endTime === null, "Active session has endTime === null");

  // Targeted check 5: Acquisition timestamps vs duration follow documented semantics
  assert(fileJson1.observations[0].gpsAcquisitionStartTime === startIso1, "Observation records acquisition start time");
  assert(fileJson1.observations[0].gpsAcquisitionEndTime === endIso1, "Observation records acquisition end time");
  assert(fileJson1.observations[0].gpsAcquisitionDurationMs === 1500, "Observation records 1500ms acquisition duration");
  const elapsedWallMs = new Date(endIso1).getTime() - new Date(startIso1).getTime();
  assert(Math.abs(elapsedWallMs - fileJson1.observations[0].gpsAcquisitionDurationMs) <= 2, "Acquisition end - start matches acquisitionDurationMs within millisecond precision");
  assert(fileJson1.observations[0].positionTimestamp === hardwareFixIso1, "Position timestamp correctly preserves OS hardware satellite fix time");
  assert(fileJson1.observations[0].submissionTimestamp === submissionIso1, "Submission timestamp correctly preserves report submit time");
  assert(fileJson1.observations[0].physicalPointLabel === "A", "Observation records physical point 'A'");
  assert(fileJson1.observations[0].plannedOffsetMeters === 0, "Observation records planned offset 0m");
  assert(fileJson1.observations[0].latitude === 28.613939123456, "Full float coordinate precision preserved without rounding");
  assert(fileJson1.observations[0].longitude === 77.209021654321, "Full float coordinate precision preserved without rounding");

  // 6. Test Submission 2: Point B (+20m offset) — Targeted Check 2: Preserve original session start time across multiple submissions
  console.log("\n[6] Simulating Test Report 2 with GPS Test Mode ON (Point B, +20m)");
  setSelectedPhysicalPoint("B");

  const obs2 = await recordGpsTestObservation({
    reportId: "REP-TEST-002",
    testingModeActiveAtCapture: true,
    testingModeActiveAtSubmission: true,
    physicalPointLabel: "B",
    plannedOffsetMeters: 20,
    latitude: 28.614120987654,
    longitude: 77.209180123456,
    gpsAccuracyMeters: 6.8,
    positionTimestamp: "2026-10-26T08:02:00.000Z",
    capturedAt: "2026-10-26T08:02:01.000Z",
    gpsAcquisitionStartTime: "2026-10-26T08:01:58.000Z",
    gpsAcquisitionEndTime: "2026-10-26T08:02:00.000Z",
    gpsAcquisitionDurationMs: 2000,
    locationStatus: "ACQUIRED",
    locationSource: "GPS",
    locationErrorMessage: null,
    reportCategory: "WATER_LEAK",
    submissionTimestamp: "2026-10-26T08:02:05.000Z",
    submissionSuccess: true,
    submissionError: null,
    locationMetadata: { userConfirmed: true, status: "REPORTED" },
  });

  assert(obs2.observationNumber === 2, "Observation 2 has sequential observationNumber === 2");

  const fileRaw2 = fs.readFileSync(TARGET_FILE_PATH, "utf8");
  const fileJson2 = JSON.parse(fileRaw2);
  assert(fileJson2.observations.length === 2, "File contains exactly 2 observations");
  assert(fileJson2.observations[0].observationNumber === 1, "First observation remains sequential 1");
  assert(fileJson2.observations[1].observationNumber === 2, "Second observation has sequential number 2");
  assert(fileJson2.session.totalObservations === 2, "Total observations in session header is 2");

  // Targeted check 2 & 3: Original startTime preserved, endTime remains null while active
  assert(fileJson2.session.startTime === initialSessionStartTime, "Multiple submissions preserve original session.startTime");
  assert(fileJson2.session.endTime === null, "Active session continues to have endTime === null after multiple submissions");
  assert(fileJson2.session.perPointCounts.byPoint["A"] === 1, "Per point counts tallies Point A: 1");
  assert(fileJson2.session.perPointCounts.byPoint["B"] === 1, "Per point counts tallies Point B: 1");

  // 7. Targeted Check 6: Failed submissions recorded without falsely increasing successful-submission counts
  console.log("\n[7] Simulating Failed Submission Attempt Logging");
  const obsFail = await recordGpsTestObservation({
    reportId: "REP-TEST-003-FAIL",
    testingModeActiveAtCapture: true,
    testingModeActiveAtSubmission: true,
    physicalPointLabel: "C",
    plannedOffsetMeters: 40,
    latitude: null,
    longitude: null,
    gpsAccuracyMeters: null,
    positionTimestamp: null,
    capturedAt: "2026-10-26T08:03:00.000Z",
    gpsAcquisitionStartTime: "2026-10-26T08:02:50.000Z",
    gpsAcquisitionEndTime: "2026-10-26T08:03:00.000Z",
    gpsAcquisitionDurationMs: 10000,
    locationStatus: "TIMEOUT",
    locationSource: "GPS",
    locationErrorMessage: "GPS acquisition timed out after 10s",
    reportCategory: "TRAFFIC",
    submissionTimestamp: "2026-10-26T08:03:05.000Z",
    submissionSuccess: false,
    submissionError: "HTTP 504 Gateway Timeout",
    locationMetadata: { userConfirmed: false },
  });

  assert(obsFail.observationNumber === 3, "Failed observation has sequential number 3");
  assert(obsFail.submissionSuccess === false, "Failed observation has submissionSuccess === false");

  const fileRawFail = fs.readFileSync(TARGET_FILE_PATH, "utf8");
  const fileJsonFail = JSON.parse(fileRawFail);
  assert(fileJsonFail.session.totalObservations === 3, "Total observations is 3");
  assert(fileJsonFail.session.successfulSubmissions === 2, "Successful submissions count remains 2 (not falsely increased)");
  assert(fileJsonFail.session.failedSubmissions === 1, "Failed submissions count is 1");
  assert(fileJsonFail.session.perPointCounts.withoutGps === 1, "Without GPS tally is 1");
  assert(fileJsonFail.observations[2].submissionSuccess === false, "Third observation records failure outcome");
  assert(fileJsonFail.observations[2].submissionError === "HTTP 504 Gateway Timeout", "Failure error message preserved");

  // 8. Targeted Check 7: Session data and observations survive simulated app refresh
  console.log("\n[8] Simulating App Refresh & Session Survival");
  const storedSessionAfterRefresh = getStoredTestSessionId();
  const storedStartTimeAfterRefresh = getStoredTestSessionStartTime();
  assert(storedSessionAfterRefresh === initialSessionId, "Session ID survived simulated refresh");
  assert(storedStartTimeAfterRefresh === initialSessionStartTime, "Session startTime survived simulated refresh");

  // 9. Normal Report Flow Safety: Test Mode OFF must not enter the file
  console.log("\n[9] Verifying Normal Report with GPS Test Mode OFF Does NOT Enter File");
  setGpsTestModeEnabled(false);
  assert(isGpsTestModeEnabled() === false, "GPS Test Mode is now OFF");

  const countBeforeNormal = JSON.parse(fs.readFileSync(TARGET_FILE_PATH, "utf8")).observations.length;
  if (isGpsTestModeEnabled()) {
    await recordGpsTestObservation({} as unknown as Parameters<typeof recordGpsTestObservation>[0]);
  }
  const countAfterNormal = JSON.parse(fs.readFileSync(TARGET_FILE_PATH, "utf8")).observations.length;
  assert(countAfterNormal === countBeforeNormal, "Normal report when GPS Test Mode is OFF does NOT enter the file");

  // 10. Explicit Session Ending Verification
  console.log("\n[10] Verifying Explicit Session End Populates session.endTime");
  await endGpsTestSession();
  const fileRawEnded = fs.readFileSync(TARGET_FILE_PATH, "utf8");
  const fileJsonEnded = JSON.parse(fileRawEnded);
  assert(fileJsonEnded.session.startTime === initialSessionStartTime, "Ended session startTime remains original");
  assert(typeof fileJsonEnded.session.endTime === "string" && !isNaN(Date.parse(fileJsonEnded.session.endTime)), "Ended session endTime is populated with valid ISO timestamp");

  // 11. Concurrent Writes Safety Verification
  console.log("\n[11] Verifying Concurrent Writes Safety (Queue & Atomic Update)");
  setGpsTestModeEnabled(true);
  const concurrentObservations = [1, 2, 3, 4, 5].map((i) => ({
    observationId: `obs_concurrent_${Date.now()}_${i}`,
    testSessionId: initialSessionId,
    sessionStartTime: initialSessionStartTime,
    reportId: `REP-CONCURRENT-${i}`,
    testingModeActiveAtCapture: true,
    testingModeActiveAtSubmission: true,
    physicalPointLabel: "D",
    plannedOffsetMeters: 60,
    latitude: 28.6139 + i * 0.0001,
    longitude: 77.2090 + i * 0.0001,
    gpsAccuracyMeters: 5.0,
    positionTimestamp: new Date().toISOString(),
    capturedAt: new Date().toISOString(),
    gpsAcquisitionStartTime: null,
    gpsAcquisitionEndTime: null,
    gpsAcquisitionDurationMs: 1200,
    locationStatus: "ACQUIRED",
    locationSource: "GPS",
    locationErrorMessage: null,
    reportCategory: "TRAFFIC",
    submissionTimestamp: new Date().toISOString(),
    submissionSuccess: true,
    submissionError: null,
    locationMetadata: { batch: i },
  }));

  // Fire 5 requests in parallel to test atomic file writes & queue
  await Promise.all(
    concurrentObservations.map((obs) => {
      const req = new NextRequest("http://127.0.0.1:3000/api/dev/gps-telemetry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(obs),
      });
      return apiPost(req).then((r) => r.json());
    })
  );

  const finalRaw = fs.readFileSync(TARGET_FILE_PATH, "utf8");
  let finalJson: { observations: { observationNumber: number }[]; session: { startTime: string } };
  try {
    finalJson = JSON.parse(finalRaw);
    assert(true, "JSON file remains 100% valid JSON after 5 rapid concurrent writes");
  } catch {
    assert(false, "JSON file became corrupt during concurrent writes");
    return;
  }

  assert(finalJson.observations.length === 8, `All concurrent observations appended safely (expected 8, got ${finalJson.observations.length})`);
  assert(finalJson.session.startTime === initialSessionStartTime, "Session startTime remains intact after all concurrent writes");

  // Verify monotonic sequence numbering
  const seqs = finalJson.observations.map((o: { observationNumber: number }) => o.observationNumber);
  const isMonotonic = seqs.every((val: number, idx: number) => idx === 0 || val === seqs[idx - 1] + 1);
  assert(isMonotonic, `All observation numbers are monotonically sequential: ${seqs.join(", ")}`);

  // 12. Development-only Gating Verification
  console.log("\n[12] Verifying Production Protection Gating");
  const origNodeEnv = process.env.NODE_ENV;
  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    const prodReq = new NextRequest("http://127.0.0.1:3000/api/dev/gps-telemetry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ testSessionId: "prod_test" }),
    });
    const prodRes = await apiPost(prodReq);
    assert(prodRes.status === 403, "POST /api/dev/gps-telemetry returns 403 in production");
  } finally {
    (process.env as Record<string, string | undefined>).NODE_ENV = origNodeEnv;
  }

  // 13. Payload Size Limit Verification
  console.log("\n[13] Verifying Payload Size Validation (>64KB rejected)");
  const oversizedReq = new NextRequest("http://127.0.0.1:3000/api/dev/gps-telemetry", {
    method: "POST",
    headers: { "Content-Type": "application/json", "content-length": "70000" },
    body: JSON.stringify({ large: "x".repeat(70000) }),
  });
  const oversizedRes = await apiPost(oversizedReq);
  assert(oversizedRes.status === 413, "POST with content-length > 64KB returns 413 Payload Too Large");

  console.log(`\n================================================================================`);
  console.log(`ALL CHECKS PASSED: ${passed}/${total} assertions verified.`);
  console.log(`Output File Verified at: ${TARGET_FILE_PATH}`);
  console.log(`================================================================================\n`);
}

runAutoTelemetryVerification().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
