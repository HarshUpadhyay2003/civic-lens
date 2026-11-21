/**
 * CivicLens Clean — GPS Movement Experiment Test Suite
 * Validates the Stationary vs Walking GPS Field Experiment Logging Update.
 * Fully non-destructive: does not modify historical session files.
 */

import {
  PHYSICAL_POINTS,
  PHYSICAL_TARGET_IDS,
  getPhysicalTargetId,
  MovementCondition,
  getDefaultTestBatchId,
  getNextCaptureSequence,
  recordGpsTestObservation,
  GpsTestObservation,
  PhysicalPointLabel,
} from "../lib/gps-test-store";
import fs from "fs";
import path from "path";

let totalTests = 0;
let passedTests = 0;

function assert(condition: boolean, testName: string) {
  totalTests++;
  if (!condition) {
    console.error(`❌ FAIL: ${testName}`);
    process.exit(1);
  }
  passedTests++;
  console.log(`✔ PASS: ${testName}`);
}

async function runExperimentTests() {
  console.log("\n=======================================================");
  console.log(" CIVICLENS CLEAN — GPS FIELD EXPERIMENT VERIFICATION  ");
  console.log("=======================================================\n");

  // -------------------------------------------------------------------
  // 1. PHYSICAL POINT LABELS & TARGET IDS
  // -------------------------------------------------------------------
  console.log("--- 1. Physical Target ID Mapping ---");
  const expectedPoints: PhysicalPointLabel[] = ["A_MINUS", "A", "B", "C", "D", "E"];
  assert(
    expectedPoints.every((pt) => pt in PHYSICAL_POINTS),
    "All six test points exist in PHYSICAL_POINTS"
  );
  assert(PHYSICAL_TARGET_IDS.A === "TARGET_A", "PHYSICAL_TARGET_IDS export is verified");

  assert(PHYSICAL_POINTS.A_MINUS.plannedOffsetMeters === -20, "A_MINUS has -20m offset");
  assert(PHYSICAL_POINTS.A.plannedOffsetMeters === 0, "A has 0m reference offset");
  assert(PHYSICAL_POINTS.B.plannedOffsetMeters === 20, "B has +20m offset");
  assert(PHYSICAL_POINTS.C.plannedOffsetMeters === 40, "C has +40m offset");
  assert(PHYSICAL_POINTS.D.plannedOffsetMeters === 60, "D has +60m offset");
  assert(PHYSICAL_POINTS.E.plannedOffsetMeters === 75, "E has +75m offset");

  assert(getPhysicalTargetId("A_MINUS") === "TARGET_A_MINUS", "A_MINUS maps to TARGET_A_MINUS");
  assert(getPhysicalTargetId("A") === "TARGET_A", "A maps to TARGET_A");
  assert(getPhysicalTargetId("B") === "TARGET_B", "B maps to TARGET_B");
  assert(getPhysicalTargetId("C") === "TARGET_C", "C maps to TARGET_C");
  assert(getPhysicalTargetId("D") === "TARGET_D", "D maps to TARGET_D");
  assert(getPhysicalTargetId("E") === "TARGET_E", "E maps to TARGET_E");
  assert(getPhysicalTargetId(null) === null, "Null point maps to null physicalTargetId");

  // -------------------------------------------------------------------
  // 2. MOVEMENT CONDITION & BATCH ISOLATION
  // -------------------------------------------------------------------
  console.log("\n--- 2. Movement Condition & Batch ID Isolation ---");
  const stationaryBatch = getDefaultTestBatchId("STATIONARY");
  const walkingBatch = getDefaultTestBatchId("WALKING");

  const testCond: MovementCondition = "STATIONARY";
  assert(testCond === "STATIONARY", "MovementCondition type allows STATIONARY");
  assert(stationaryBatch.startsWith("GPS_STATIONARY_"), "Stationary batch ID starts with GPS_STATIONARY_");
  assert(walkingBatch.startsWith("GPS_WALKING_"), "Walking batch ID starts with GPS_WALKING_");
  assert(stationaryBatch !== walkingBatch, "Stationary and Walking batch IDs are distinct");

  // -------------------------------------------------------------------
  // 3. OBSERVATION RECORDING: STATIONARY (NO INVENTED STEPS)
  // -------------------------------------------------------------------
  console.log("\n--- 3. Stationary Observation Recording ---");
  const nowIso = new Date().toISOString();
  const stationaryObs = await recordGpsTestObservation({
    reportId: "REP-EXP-001",
    testingModeActiveAtCapture: true,
    testingModeActiveAtSubmission: true,
    physicalPointLabel: "A",
    plannedOffsetMeters: 0,
    movementCondition: "STATIONARY",
    testBatchId: stationaryBatch,
    physicalTargetId: "TARGET_A",
    captureSequence: 1,
    approxMovementSteps: 5, // Even if mistakenly passed, stationary MUST force null!
    movementDistanceEstimateMeters: null,
    latitude: 28.6139,
    longitude: 77.2090,
    gpsAccuracyMeters: 4.2,
    positionTimestamp: nowIso,
    capturedAt: nowIso,
    gpsAcquisitionStartTime: nowIso,
    gpsAcquisitionEndTime: nowIso,
    gpsAcquisitionDurationMs: 1200,
    locationStatus: "SUCCESS",
    locationSource: "device_geolocation",
    locationErrorMessage: null,
    reportCategory: "garbage-accumulation",
    submissionTimestamp: nowIso,
    submissionSuccess: true,
    submissionError: null,
    locationMetadata: { test: true },
  });

  const typedObs: GpsTestObservation = stationaryObs;
  assert(typedObs.observationId.length > 0, "Typed GpsTestObservation created successfully");
  const nextSeq = await getNextCaptureSequence(stationaryBatch, "A", "STATIONARY");
  assert(typeof nextSeq === "number" && nextSeq >= 1, "getNextCaptureSequence returns positive integer");
  assert(stationaryObs.movementCondition === "STATIONARY", "Movement condition is STATIONARY");
  assert(stationaryObs.testBatchId === stationaryBatch, "Stationary testBatchId is recorded");
  assert(stationaryObs.physicalTargetId === "TARGET_A", "Target ID is TARGET_A");
  assert(stationaryObs.captureSequence === 1, "Capture sequence is 1");
  assert(
    stationaryObs.approxMovementSteps === null,
    "Stationary observation strictly enforces approxMovementSteps === null (no invented steps)"
  );
  assert(stationaryObs.movementDistanceEstimateMeters === null, "movementDistanceEstimateMeters is null");
  assert(stationaryObs.submissionSuccess === true, "submissionSuccess is true");
  assert(stationaryObs.latitude === 28.6139, "Latitude float precision is preserved");
  assert(stationaryObs.longitude === 77.2090, "Longitude float precision is preserved");

  // -------------------------------------------------------------------
  // 4. OBSERVATION RECORDING: WALKING (STEPS PERMITTED, NO PSEUDO-PRECISION)
  // -------------------------------------------------------------------
  console.log("\n--- 4. Walking Observation Recording ---");
  const walkingObs = await recordGpsTestObservation({
    reportId: "REP-EXP-002",
    testingModeActiveAtCapture: true,
    testingModeActiveAtSubmission: true,
    physicalPointLabel: "A",
    plannedOffsetMeters: 0,
    movementCondition: "WALKING",
    testBatchId: walkingBatch,
    physicalTargetId: "TARGET_A",
    captureSequence: 1,
    approxMovementSteps: 4,
    movementDistanceEstimateMeters: null, // No pseudo-precise surveyed distance
    latitude: 28.6140,
    longitude: 77.2091,
    gpsAccuracyMeters: 5.1,
    positionTimestamp: nowIso,
    capturedAt: nowIso,
    gpsAcquisitionStartTime: nowIso,
    gpsAcquisitionEndTime: nowIso,
    gpsAcquisitionDurationMs: 1400,
    locationStatus: "SUCCESS",
    locationSource: "device_geolocation",
    locationErrorMessage: null,
    reportCategory: "garbage-accumulation",
    submissionTimestamp: nowIso,
    submissionSuccess: true,
    submissionError: null,
    locationMetadata: { test: true },
  });

  assert(walkingObs.movementCondition === "WALKING", "Movement condition is WALKING");
  assert(walkingObs.testBatchId === walkingBatch, "Walking testBatchId is recorded");
  assert(walkingObs.physicalTargetId === "TARGET_A", "Target ID is TARGET_A");
  assert(walkingObs.captureSequence === 1, "Walking sequence is 1");
  assert(walkingObs.approxMovementSteps === 4, "Walking observation recorded approxMovementSteps = 4");
  assert(
    walkingObs.movementDistanceEstimateMeters === null,
    "Walking observation does not fabricate pseudo-precise surveyed ground truth distance"
  );

  // -------------------------------------------------------------------
  // 5. FAILED CAPTURE HANDLING (DOES NOT ADVANCE SUCCESSFUL COUNT)
  // -------------------------------------------------------------------
  console.log("\n--- 5. Failed Capture Handling ---");
  const failedObs = await recordGpsTestObservation({
    reportId: "REP-EXP-FAIL",
    testingModeActiveAtCapture: true,
    testingModeActiveAtSubmission: true,
    physicalPointLabel: "B",
    plannedOffsetMeters: 20,
    movementCondition: "WALKING",
    testBatchId: walkingBatch,
    physicalTargetId: "TARGET_B",
    captureSequence: 1,
    approxMovementSteps: 3,
    movementDistanceEstimateMeters: null,
    latitude: null,
    longitude: null,
    gpsAccuracyMeters: null,
    positionTimestamp: null,
    capturedAt: nowIso,
    gpsAcquisitionStartTime: nowIso,
    gpsAcquisitionEndTime: nowIso,
    gpsAcquisitionDurationMs: 10000,
    locationStatus: "TIMEOUT",
    locationSource: "device_geolocation",
    locationErrorMessage: "GPS acquisition timed out",
    reportCategory: "garbage-accumulation",
    submissionTimestamp: nowIso,
    submissionSuccess: false,
    submissionError: "Network connection timeout",
    locationMetadata: null,
  });

  assert(failedObs.submissionSuccess === false, "Failed observation recorded with submissionSuccess = false");
  assert(failedObs.submissionError === "Network connection timeout", "Failure error message preserved");
  assert(failedObs.locationStatus === "TIMEOUT", "Location status TIMEOUT preserved");

  // -------------------------------------------------------------------
  // 6. BACKWARDS COMPATIBILITY & HISTORICAL DATA INTEGRITY (61 OBSERVATIONS)
  // -------------------------------------------------------------------
  console.log("\n--- 6. Backwards Compatibility with Historical Phase 1 Data ---");
  const phase1Path = path.join(
    __dirname,
    "..",
    ".local-test-data",
    "mixed_physical_test_dataset_pahse1.json"
  );

  assert(fs.existsSync(phase1Path), "Historical Phase 1 dataset file exists");
  const phase1Raw = fs.readFileSync(phase1Path, "utf8");
  const phase1Data = JSON.parse(phase1Raw);

  assert(phase1Data.schemaVersion === "1.0.0", "Historical file schemaVersion is 1.0.0");
  assert(Array.isArray(phase1Data.observations), "Historical observations is an array");
  assert(phase1Data.observations.length === 61, "Historical dataset has exactly 61 observations");

  // Verify historical observations are untouched and condition is not fabricated
  let allHistoricalConditionUnspecified = true;
  for (const obs of phase1Data.observations) {
    if (obs.movementCondition !== undefined && obs.movementCondition !== null) {
      allHistoricalConditionUnspecified = false;
      break;
    }
  }
  assert(
    allHistoricalConditionUnspecified,
    "Historical observations represent movement condition as undefined/null (not retroactively inferred)"
  );

  // Verify historical coordinates and labels remain valid
  const obs0 = phase1Data.observations[0];
  assert(typeof obs0.latitude === "number", "Historical observation 0 has valid numeric latitude");
  assert(typeof obs0.longitude === "number", "Historical observation 0 has valid numeric longitude");
  assert(typeof obs0.physicalPointLabel === "string", "Historical observation 0 has valid physicalPointLabel");
  assert(typeof obs0.observationNumber === "number", "Historical observation 0 has valid observationNumber");

  // -------------------------------------------------------------------
  // 7. SWITCHING POINTS & CONDITIONS DOES NOT CAUSE STALE METADATA
  // -------------------------------------------------------------------
  console.log("\n--- 7. Stale Metadata Prevention on Point & Condition Switch ---");
  const switchedObs1 = await recordGpsTestObservation({
    reportId: "REP-SWITCH-1",
    testingModeActiveAtCapture: true,
    testingModeActiveAtSubmission: true,
    physicalPointLabel: "C",
    plannedOffsetMeters: 40,
    movementCondition: "STATIONARY",
    testBatchId: "GPS_STATIONARY_BATCH_A",
    physicalTargetId: "TARGET_C",
    captureSequence: 1,
    approxMovementSteps: null,
    movementDistanceEstimateMeters: null,
    latitude: 28.6145,
    longitude: 77.2095,
    gpsAccuracyMeters: 3.5,
    positionTimestamp: nowIso,
    capturedAt: nowIso,
    gpsAcquisitionStartTime: nowIso,
    gpsAcquisitionEndTime: nowIso,
    gpsAcquisitionDurationMs: 1500,
    locationStatus: "SUCCESS",
    locationSource: "device_geolocation",
    locationErrorMessage: null,
    reportCategory: "garbage-accumulation",
    submissionTimestamp: nowIso,
    submissionSuccess: true,
    submissionError: null,
    locationMetadata: null,
  });

  const switchedObs2 = await recordGpsTestObservation({
    reportId: "REP-SWITCH-2",
    testingModeActiveAtCapture: true,
    testingModeActiveAtSubmission: true,
    physicalPointLabel: "D",
    plannedOffsetMeters: 60,
    movementCondition: "WALKING",
    testBatchId: "GPS_WALKING_BATCH_B",
    physicalTargetId: "TARGET_D",
    captureSequence: 2,
    approxMovementSteps: 5,
    movementDistanceEstimateMeters: 3.8,
    latitude: 28.6150,
    longitude: 77.2100,
    gpsAccuracyMeters: 4.0,
    positionTimestamp: nowIso,
    capturedAt: nowIso,
    gpsAcquisitionStartTime: nowIso,
    gpsAcquisitionEndTime: nowIso,
    gpsAcquisitionDurationMs: 1800,
    locationStatus: "SUCCESS",
    locationSource: "device_geolocation",
    locationErrorMessage: null,
    reportCategory: "overflowing-bin",
    submissionTimestamp: nowIso,
    submissionSuccess: true,
    submissionError: null,
    locationMetadata: null,
  });

  assert(switchedObs1.physicalPointLabel === "C", "First obs has point C");
  assert(switchedObs1.plannedOffsetMeters === 40, "First obs has offset 40m");
  assert(switchedObs1.physicalTargetId === "TARGET_C", "First obs target is TARGET_C");
  assert(switchedObs1.movementCondition === "STATIONARY", "First obs condition is STATIONARY");
  assert(switchedObs1.approxMovementSteps === null, "First obs steps is null");

  assert(switchedObs2.physicalPointLabel === "D", "Second obs has point D");
  assert(switchedObs2.plannedOffsetMeters === 60, "Second obs has offset 60m");
  assert(switchedObs2.physicalTargetId === "TARGET_D", "Second obs target is TARGET_D");
  assert(switchedObs2.movementCondition === "WALKING", "Second obs condition is WALKING");
  assert(switchedObs2.approxMovementSteps === 5, "Second obs has steps = 5");
  assert(switchedObs2.movementDistanceEstimateMeters === 3.8, "Second obs has distance estimate = 3.8");

  console.log("\n=======================================================");
  console.log(` ALL CHECKS PASSED: ${passedTests} / ${totalTests} assertions`);
  console.log("=======================================================\n");
}

runExperimentTests().catch((err) => {
  console.error("Test execution error:", err);
  process.exit(1);
});
