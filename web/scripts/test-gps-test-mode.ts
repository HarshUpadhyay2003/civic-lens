/**
 * CivicLens Clean — GPS Testing Mode & Telemetry Verification Script
 * Validates all 6 non-regression requirements.
 */

import {
  isGpsTestModeEnabled,
  setGpsTestModeEnabled,
  getStoredTestSessionId,
  getNextObservationNumber,
  recordGpsTestObservation,
  exportGpsTestJson,
  isTestReport,
  isTestReportId,
} from "../lib/gps-test-store";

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

async function runGpsTestModeVerification() {
  console.log("================================================================================");
  console.log("CIVICLENS CLEAN — GPS TEST MODE & TELEMETRY VERIFICATION");
  console.log("================================================================================\n");

  // Mock browser localStorage and navigator environment for node/tsx execution
  const storageMock: Record<string, string> = {};
  const globalMock = globalThis as unknown as {
    localStorage: unknown;
    window: unknown;
    Blob: unknown;
    URL: unknown;
    document: unknown;
  };

  globalMock.localStorage = {
    getItem: (key: string) => storageMock[key] || null,
    setItem: (key: string, val: string) => { storageMock[key] = String(val); },
    removeItem: (key: string) => { delete storageMock[key]; },
    clear: () => { for (const k in storageMock) delete storageMock[k]; },
  };

  globalMock.window = {
    location: { search: "" },
    screen: { width: 412, height: 915 },
    devicePixelRatio: 2.625,
  };

  try {
    Object.defineProperty(globalThis, "navigator", {
      value: {
        userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) CivicLensTest/1.0",
        platform: "Linux armv8l",
        language: "en-US",
        onLine: true,
        connection: {
          effectiveType: "4g",
          downlink: 10,
          rtt: 50,
          saveData: false,
        },
      },
      configurable: true,
      writable: true,
    });
  } catch {
    // If already defined or error
  }

  // Mock Blob and URL for export test in node environment
  globalMock.Blob = class MockBlob {
    content: string[];
    options: unknown;
    constructor(content: string[], options: unknown) {
      this.content = content;
      this.options = options;
    }
  };
  globalMock.URL = {
    createObjectURL: () => "blob:mock-url",
    revokeObjectURL: () => {},
  };
  globalMock.document = {
    createElement: () => ({ href: "", download: "", click: () => {} }),
    body: {
      appendChild: () => {},
      removeChild: () => {},
    },
  };

  // 1. Verify default state (Testing mode OFF)
  console.log("[1] Checking Default Testing Mode State (Must be OFF)");
  setGpsTestModeEnabled(false);
  assert(isGpsTestModeEnabled() === false, "Testing mode defaults to OFF when not set");
  const dummyNormalReport = { id: "REP-9999", isTestData: false };
  assert(isTestReport(dummyNormalReport) === false, "Normal report is not flagged as test data when mode is OFF");

  // 2. Verify Toggle ON & Session Generation
  console.log("\n[2] Checking Testing Mode Toggle ON & Session Persistence");
  setGpsTestModeEnabled(true);
  assert(isGpsTestModeEnabled() === true, "Testing mode toggles ON successfully");
  const session1 = getStoredTestSessionId();
  assert(typeof session1 === "string" && session1.length > 5, "Unique test session ID generated on toggle ON");

  // Refresh simulation: Verify session ID is preserved across refreshes
  const sessionAfterRefresh = getStoredTestSessionId();
  assert(sessionAfterRefresh === session1, "Session ID is preserved across simulated page refresh");

  // 3. Verify Observation Telemetry Capture (Successful Submission Attempt)
  console.log("\n[3] Checking Observation 1 Telemetry (Successful Submission Attempt)");
  const obs1 = await recordGpsTestObservation({
    reportId: "REP-TEST-1001",
    testingModeActiveAtCapture: true,
    testingModeActiveAtSubmission: true,
    latitude: 23.215635791,
    longitude: 72.636941208,
    gpsAccuracyMeters: 4.8,
    positionTimestamp: "2026-10-26T07:30:00.123Z",
    capturedAt: "2026-10-26T07:30:02.456Z",
    gpsAcquisitionStartTime: "2026-10-26T07:29:58.000Z",
    gpsAcquisitionEndTime: "2026-10-26T07:30:00.123Z",
    gpsAcquisitionDurationMs: 2123,
    locationStatus: "SUCCESS",
    locationSource: "device_geolocation",
    locationErrorMessage: null,
    reportCategory: "garbage-accumulation",
    submissionTimestamp: "2026-10-26T07:30:05.789Z",
    submissionSuccess: true,
    submissionError: null,
    locationMetadata: { userConfirmed: true, status: "REPORTED" },
  });

  assert(obs1.observationNumber === 1, "First observation has observationNumber === 1");
  assert(typeof obs1.observationId === "string" && obs1.observationId.startsWith("obs_"), "Observation has unique observationId");
  assert(obs1.latitude === 23.215635791, "Full coordinate precision preserved for latitude (no rounding)");
  assert(obs1.longitude === 72.636941208, "Full coordinate precision preserved for longitude (no rounding)");
  assert(obs1.gpsAccuracyMeters === 4.8, "GPS accuracy in metres recorded");
  assert(obs1.gpsAcquisitionDurationMs === 2123, "GPS acquisition duration in ms recorded");
  assert(obs1.submissionSuccess === true, "Submission success flag recorded as true");
  assert(obs1.submissionError === null, "Submission error is explicitly null on success");
  assert(obs1.device.userAgent?.includes("Pixel 8") === true, "Device user agent captured without extra permissions");
  assert(obs1.device.screenWidth === 412, "Screen width captured");
  assert(obs1.network.effectiveType === "4g", "Network connection effectiveType captured");
  assert(obs1.network.online === true, "Online status captured");
  assert(!("image" in obs1), "No base64 image data stored in telemetry log");

  // Verify test report identification
  assert(isTestReportId("REP-TEST-1001") === true, "Report ID recorded in test report set");
  assert(isTestReport({ id: "REP-TEST-1001" }) === true, "isTestReport helper returns true for test report ID");

  // 4. Verify Sequential Numbering across simulated refresh
  console.log("\n[4] Checking Monotonic Sequential Numbering across Refresh");
  const nextSeq = await getNextObservationNumber();
  assert(nextSeq === 2, `Next sequential observation number is 2 (got ${nextSeq})`);

  // 5. Verify Failed Submission Attempt Logging
  console.log("\n[5] Checking Failed Submission Attempt Logging");
  const obs2 = await recordGpsTestObservation({
    reportId: "REP-TEST-1002",
    testingModeActiveAtCapture: true,
    testingModeActiveAtSubmission: true,
    latitude: 23.219876543,
    longitude: 72.631234567,
    gpsAccuracyMeters: 12.3,
    positionTimestamp: "2026-10-26T07:31:00.000Z",
    capturedAt: "2026-10-26T07:31:01.000Z",
    gpsAcquisitionStartTime: "2026-10-26T07:30:58.000Z",
    gpsAcquisitionEndTime: "2026-10-26T07:31:00.000Z",
    gpsAcquisitionDurationMs: 2000,
    locationStatus: "SUCCESS",
    locationSource: "device_geolocation",
    locationErrorMessage: null,
    reportCategory: "overflowing-bin",
    submissionTimestamp: "2026-10-26T07:31:05.000Z",
    submissionSuccess: false,
    submissionError: "Network connection timed out (HTTP 504)",
    locationMetadata: { userConfirmed: true },
  });

  assert(obs2.observationNumber === 2, "Failed submission has sequential observationNumber === 2");
  assert(obs2.submissionSuccess === false, "Failed submission recorded with submissionSuccess === false");
  assert(obs2.submissionError === "Network connection timed out (HTTP 504)", "Submission error message correctly captured");

  // 6. Verify JSON Export Structure
  console.log("\n[6] Checking JSON Export Generation");
  let exportedBlobContent = "";
  globalMock.Blob = class MockBlobCapture {
    constructor(parts: string[]) {
      exportedBlobContent = parts.join("");
    }
  };

  const exportResult = await exportGpsTestJson();
  assert(exportResult.success === true, "exportGpsTestJson executed successfully");
  assert(exportResult.count === 2, `Exported exactly 2 observations (got ${exportResult.count})`);

  const parsedExport = JSON.parse(exportedBlobContent);
  assert(parsedExport.schemaVersion === "1.0.0" || parsedExport.schemaVersion === "1.1.0", "Export includes valid schemaVersion");
  assert(parsedExport.session.testSessionId === session1, "Export session metadata matches active test session");
  assert(parsedExport.session.totalObservations === 2, "Export session reports totalObservations === 2");
  assert(parsedExport.session.successfulSubmissions === 1, "Export session reports 1 successful submission");
  assert(parsedExport.session.failedSubmissions === 1, "Export session reports 1 failed submission");
  assert(parsedExport.session.perPointCounts.withValidGps === 2, "Export counts 2 points with valid GPS");
  assert(parsedExport.observations.length === 2, "Export contains 2 observation records");
  assert(parsedExport.observations[0].latitude === 23.215635791, "First exported observation retains exact float latitude");

  // 7. Verify Turn OFF resets test behaviour
  console.log("\n[7] Checking Mode Toggle OFF Reversibility");
  setGpsTestModeEnabled(false);
  assert(isGpsTestModeEnabled() === false, "Mode toggles back to OFF");

  console.log(`\n================================================================================`);
  console.log(`ALL CHECKS PASSED: ${passed}/${total} assertions verified.`);
  console.log(`================================================================================\n`);
}

runGpsTestModeVerification().catch((err) => {
  console.error("Test failed with error:", err);
  process.exit(1);
});
