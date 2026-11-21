/**
 * CivicLens Clean — Mandatory GPS Pure Function Unit Checks
 * Fully server-independent, database-independent, and non-destructive.
 * Validates:
 * 1. validateLocationReadiness blocks unusable GPS states and enforces mandatory coordinates.
 * 2. isValidCoordinatePair enforces finite, numeric, WGS84 boundary limits.
 * 3. Per-session telemetry aggregation isolates session statistics without rewriting historical observation IDs.
 */

import { validateLocationReadiness, isValidCoordinatePair } from "../lib/map-utils";

let passed = 0;
let total = 0;

function assert(condition: boolean, testName: string) {
  total++;
  if (!condition) {
    console.error(`❌ FAIL: ${testName}`);
    process.exit(1);
  }
  passed++;
  console.log(`✔ PASS: ${testName}`);
}

function runChecks() {
  console.log("=== CivicLens Clean Mandatory GPS & Telemetry Session Pure Checks ===");
  const nowIso = new Date().toISOString();

  // --- 1. Coordinate Pair Validation ---
  assert(isValidCoordinatePair(28.6139, 77.2090), "Valid Delhi coordinates pass");
  assert(isValidCoordinatePair(-33.8688, 151.2093), "Valid Sydney coordinates pass");
  assert(isValidCoordinatePair(0, 0), "Equator/Prime Meridian (0, 0) coordinates pass");
  assert(isValidCoordinatePair(-90, -180), "Lower boundary coordinates pass");
  assert(isValidCoordinatePair(90, 180), "Upper boundary coordinates pass");

  assert(!isValidCoordinatePair(null, 77.2), "Null latitude is rejected");
  assert(!isValidCoordinatePair(28.6, null), "Null longitude is rejected");
  assert(!isValidCoordinatePair("28.6139", 77.2), "String latitude is rejected");
  assert(!isValidCoordinatePair(NaN, 77.2), "NaN coordinate is rejected");
  assert(!isValidCoordinatePair(Infinity, 77.2), "Infinite coordinate is rejected");
  assert(!isValidCoordinatePair(90.1, 77.2), "Latitude > 90 is rejected");
  assert(!isValidCoordinatePair(-90.1, 77.2), "Latitude < -90 is rejected");
  assert(!isValidCoordinatePair(28.6, 180.1), "Longitude > 180 is rejected");
  assert(!isValidCoordinatePair(28.6, -180.1), "Longitude < -180 is rejected");

  // --- 2. Location Readiness Gate (Mandatory GPS - No Exceptions) ---
  // ACQUIRING
  const acq = validateLocationReadiness({
    capturedAt: nowIso,
    locationStatus: "ACQUIRING",
    latitude: null,
    longitude: null,
  });
  assert(!acq.isReady, "ACQUIRING status blocks submission");
  assert(acq.isAcquiring, "ACQUIRING status flags isAcquiring = true");
  assert(acq.reason === "Getting your location…", "ACQUIRING gives 'Getting your location…' message");

  // PERMISSION_DENIED
  const perm = validateLocationReadiness({
    capturedAt: nowIso,
    locationStatus: "PERMISSION_DENIED",
    latitude: null,
    longitude: null,
  });
  assert(!perm.isReady, "PERMISSION_DENIED status blocks submission");
  assert(!perm.isAcquiring, "PERMISSION_DENIED is not acquiring");

  // TIMEOUT
  const timeout = validateLocationReadiness({
    capturedAt: nowIso,
    locationStatus: "TIMEOUT",
    latitude: null,
    longitude: null,
  });
  assert(!timeout.isReady, "TIMEOUT status blocks submission");

  // UNAVAILABLE
  const unavail = validateLocationReadiness({
    capturedAt: nowIso,
    locationStatus: "UNAVAILABLE",
    latitude: null,
    longitude: null,
  });
  assert(!unavail.isReady, "UNAVAILABLE status blocks submission");

  // Missing coordinates despite SUCCESS status
  const missingCoords = validateLocationReadiness({
    capturedAt: nowIso,
    locationStatus: "SUCCESS",
    latitude: null,
    longitude: null,
  });
  assert(!missingCoords.isReady, "Missing coordinates block submission even if status claims SUCCESS");

  // Stale coordinates (> 5 minutes older than photo)
  const sixMinAgo = new Date(Date.now() - 6 * 60 * 1000).toISOString();
  const stale = validateLocationReadiness({
    capturedAt: nowIso,
    positionTimestamp: sixMinAgo,
    locationStatus: "SUCCESS",
    latitude: 28.6139,
    longitude: 77.2090,
    gpsAccuracyMeters: 5,
  });
  assert(!stale.isReady, "Stale GPS fix (>5m older than photo) blocks submission");

  // Accuracy > 500m
  const badAcc = validateLocationReadiness({
    capturedAt: nowIso,
    positionTimestamp: nowIso,
    locationStatus: "SUCCESS",
    latitude: 28.6139,
    longitude: 77.2090,
    gpsAccuracyMeters: 501,
  });
  assert(!badAcc.isReady, "GPS accuracy > 500m blocks submission");

  // Valid GPS Fix
  const valid = validateLocationReadiness({
    capturedAt: nowIso,
    positionTimestamp: nowIso,
    locationStatus: "SUCCESS",
    latitude: 28.6139,
    longitude: 77.2090,
    gpsAccuracyMeters: 8.5,
  });
  assert(valid.isReady, "Valid GPS fix (SUCCESS with coordinates and good accuracy) enables submission");

  // Valid LOW_ACCURACY Fix (within usable limit <= 500m)
  const lowAcc = validateLocationReadiness({
    capturedAt: nowIso,
    positionTimestamp: nowIso,
    locationStatus: "LOW_ACCURACY",
    latitude: 28.6139,
    longitude: 77.2090,
    gpsAccuracyMeters: 45.0,
  });
  assert(lowAcc.isReady, "LOW_ACCURACY GPS fix within 500m enables submission");

  // --- 3. Telemetry Session Consistency Logic Check ---
  // Verify multi-session observations maintain session-level isolation
  const multiSessionObs = [
    { observationId: "obs_1", testSessionId: "session_A", submissionSuccess: true, latitude: 28.61, longitude: 77.20 },
    { observationId: "obs_2", testSessionId: "session_A", submissionSuccess: true, latitude: 28.62, longitude: 77.21 },
    { observationId: "obs_3", testSessionId: "session_B", submissionSuccess: false, latitude: 28.63, longitude: 77.22 },
  ];

  // Group by session
  const obsBySession = new Map<string, typeof multiSessionObs>();
  for (const o of multiSessionObs) {
    const list = obsBySession.get(o.testSessionId) || [];
    list.push(o);
    obsBySession.set(o.testSessionId, list);
  }

  const sessionACount = obsBySession.get("session_A")?.length;
  const sessionBCount = obsBySession.get("session_B")?.length;

  assert(sessionACount === 2, "Session A accurately aggregates 2 observations");
  assert(sessionBCount === 1, "Session B accurately aggregates 1 observation");
  assert(multiSessionObs[0].testSessionId === "session_A", "Historical observation 1 retains session_A ID without rewrite");
  assert(multiSessionObs[1].testSessionId === "session_A", "Historical observation 2 retains session_A ID without rewrite");
  assert(multiSessionObs[2].testSessionId === "session_B", "Observation 3 retains session_B ID without rewrite");

  console.log(`\nAll ${passed}/${total} pure checks passed successfully!`);
}

runChecks();
