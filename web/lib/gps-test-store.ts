/**
 * CivicLens Clean — GPS Testing Mode & Telemetry Persistence (IndexedDB)
 * Minimal, native implementation adhering to Ponytail guidelines.
 */

import { isDebugModeEnabled } from "./debug-config";
import { CanonicalLocationSnapshot } from "@/types/report";

export const GPS_TEST_MODE_KEY = "civiclens_gps_test_mode";
export const GPS_TEST_SESSION_ID_KEY = "civiclens_gps_test_session_id";
export const GPS_TEST_REPORT_IDS_KEY = "civiclens_gps_test_report_ids";
export const GPS_TEST_SESSION_START_KEY = "civiclens_gps_test_session_start";
export const GPS_TEST_SEQ_KEY = "civiclens_gps_test_seq";

const DB_NAME = "civiclens_gps_test_db";
const DB_VERSION = 1;
const STORE_NAME = "observations";

export interface DeviceTelemetry {
  userAgent: string | null;
  platform: string | null;
  screenWidth: number | null;
  screenHeight: number | null;
  devicePixelRatio: number | null;
  language: string | null;
}

export interface NetworkTelemetry {
  online: boolean | null;
  effectiveType: string | null;
  downlink: number | null;
  rtt: number | null;
  saveData: boolean | null;
}

export type PhysicalPointLabel = "A_MINUS" | "A" | "B" | "C" | "D" | "E";

export interface PhysicalPointDefinition {
  label: PhysicalPointLabel;
  plannedOffsetMeters: number;
  displayName: string;
}

export const PHYSICAL_POINTS: Record<PhysicalPointLabel, PhysicalPointDefinition> = {
  A_MINUS: { label: "A_MINUS", plannedOffsetMeters: -20, displayName: "A- (-20m)" },
  A: { label: "A", plannedOffsetMeters: 0, displayName: "A (0m ref)" },
  B: { label: "B", plannedOffsetMeters: 20, displayName: "B (+20m)" },
  C: { label: "C", plannedOffsetMeters: 40, displayName: "C (+40m)" },
  D: { label: "D", plannedOffsetMeters: 60, displayName: "D (+60m)" },
  E: { label: "E", plannedOffsetMeters: 75, displayName: "E (+75m)" },
};

export const PHYSICAL_TARGET_IDS: Record<PhysicalPointLabel, string> = {
  A_MINUS: "TARGET_A_MINUS",
  A: "TARGET_A",
  B: "TARGET_B",
  C: "TARGET_C",
  D: "TARGET_D",
  E: "TARGET_E",
};

export function getPhysicalTargetId(point: PhysicalPointLabel | null | undefined): string | null {
  if (!point) return null;
  return PHYSICAL_TARGET_IDS[point] || `TARGET_${point}`;
}

export type MovementCondition = "STATIONARY" | "WALKING";

export const GPS_TEST_POINT_KEY = "civiclens_gps_test_point";
export const GPS_TEST_MOVEMENT_KEY = "civiclens_gps_test_movement_condition";
export const GPS_TEST_BATCH_ID_KEY_PREFIX = "civiclens_gps_test_batch_id_";
export const GPS_TEST_STEPS_KEY = "civiclens_gps_test_approx_steps";

export function getSelectedPhysicalPoint(): PhysicalPointLabel | null {
  if (typeof window === "undefined") return null;
  try {
    const val = localStorage.getItem(GPS_TEST_POINT_KEY);
    if (val && val in PHYSICAL_POINTS) {
      return val as PhysicalPointLabel;
    }
    return null;
  } catch {
    return null;
  }
}

export function setSelectedPhysicalPoint(point: PhysicalPointLabel | null): void {
  if (typeof window === "undefined") return;
  try {
    if (point && point in PHYSICAL_POINTS) {
      localStorage.setItem(GPS_TEST_POINT_KEY, point);
    } else {
      localStorage.removeItem(GPS_TEST_POINT_KEY);
    }
  } catch {
    // Ignore
  }
}

export function getSelectedMovementCondition(): MovementCondition | null {
  if (typeof window === "undefined") return null;
  try {
    const val = localStorage.getItem(GPS_TEST_MOVEMENT_KEY);
    if (val === "STATIONARY" || val === "WALKING") {
      return val;
    }
    return null;
  } catch {
    return null;
  }
}

export function setSelectedMovementCondition(cond: MovementCondition | null): void {
  if (typeof window === "undefined") return;
  try {
    if (cond === "STATIONARY" || cond === "WALKING") {
      localStorage.setItem(GPS_TEST_MOVEMENT_KEY, cond);
    } else {
      localStorage.removeItem(GPS_TEST_MOVEMENT_KEY);
    }
  } catch {
    // Ignore
  }
}

export function getDefaultTestBatchId(condition: MovementCondition): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `GPS_${condition}_${yyyy}_${mm}_${dd}`;
}

export function getTestBatchId(condition: MovementCondition | null): string | null {
  if (!condition) return null;
  if (typeof window === "undefined") return getDefaultTestBatchId(condition);
  try {
    const key = `${GPS_TEST_BATCH_ID_KEY_PREFIX}${condition}`;
    const stored = localStorage.getItem(key);
    if (stored && stored.trim().length > 0) return stored.trim();
    const defaultId = getDefaultTestBatchId(condition);
    localStorage.setItem(key, defaultId);
    return defaultId;
  } catch {
    return getDefaultTestBatchId(condition);
  }
}

export function setTestBatchId(condition: MovementCondition, batchId: string): void {
  if (typeof window === "undefined") return;
  try {
    if (batchId && batchId.trim().length > 0) {
      localStorage.setItem(`${GPS_TEST_BATCH_ID_KEY_PREFIX}${condition}`, batchId.trim());
    }
  } catch {
    // Ignore
  }
}

export function resetTestBatchId(condition: MovementCondition): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).substring(2, 6);
  const newBatchId = `GPS_${condition}_${yyyy}_${mm}_${dd}_${rand}`;
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(`${GPS_TEST_BATCH_ID_KEY_PREFIX}${condition}`, newBatchId);
    } catch {
      // Ignore
    }
  }
  return newBatchId;
}

export function getApproxMovementSteps(): number | null {
  if (typeof window === "undefined") return 4;
  try {
    const stored = localStorage.getItem(GPS_TEST_STEPS_KEY);
    if (stored !== null) {
      const parsed = parseInt(stored, 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    return 4; // default 4 steps
  } catch {
    return 4;
  }
}

export function setApproxMovementSteps(steps: number | null): void {
  if (typeof window === "undefined") return;
  try {
    if (steps !== null && steps > 0) {
      localStorage.setItem(GPS_TEST_STEPS_KEY, String(steps));
    } else {
      localStorage.removeItem(GPS_TEST_STEPS_KEY);
    }
  } catch {
    // Ignore
  }
}

export interface GpsTestObservation {
  observationNumber: number;
  observationId: string;
  testSessionId: string;
  physicalPointLabel: PhysicalPointLabel | null;
  plannedOffsetMeters: number | null;
  reportId: string | null;
  testingModeActiveAtCapture: boolean;
  testingModeActiveAtSubmission: boolean;
  latitude: number | null;
  longitude: number | null;
  gpsAccuracyMeters: number | null;
  positionTimestamp: string | null;
  capturedAt: string | null;
  gpsAcquisitionStartTime: string | null;
  gpsAcquisitionEndTime: string | null;
  gpsAcquisitionDurationMs: number | null;
  locationStatus: string | null;
  locationSource: string | null;
  locationErrorMessage: string | null;
  device: DeviceTelemetry;
  network: NetworkTelemetry;
  environment: {
    nodeEnv: string;
    clientOrigin: string | null;
    platform: string | null;
  };
  reportCategory: string | null;
  submissionTimestamp: string;
  submissionSuccess: boolean;
  submissionError: string | null;
  locationMetadata: Record<string, unknown> | null;

  // --- Field Experiment Extensions (v1.1.0) ---
  movementCondition?: MovementCondition | null;
  testBatchId?: string | null;
  physicalTargetId?: string | null;
  captureSequence?: number | null;
  approxMovementSteps?: number | null;
  movementDistanceEstimateMeters?: number | null;

  // --- Canonical Location Snapshot & Refreshed Status ---
  locationSnapshot?: CanonicalLocationSnapshot | null;
  isExplicitlyRefreshed?: boolean | null;
}

export interface GpsTestExportSchema {
  schemaVersion: "1.0.0" | "1.1.0";
  exportTimestamp: string;
  session: {
    testSessionId: string;
    totalObservations: number;
    successfulSubmissions: number;
    failedSubmissions: number;
    startTime: string | null;
    endTime: string | null;
    perPointCounts: {
      withValidGps: number;
      withoutGps: number;
      byCategory: Record<string, number>;
      byPoint?: Record<string, number>;
      byCondition?: {
        stationary: number;
        walking: number;
        unspecified: number;
      };
    };
  };
  observations: GpsTestObservation[];
}

const fallbackObservations: GpsTestObservation[] = [];

function openTestDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB is not supported in this environment"));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "observationId" });
        store.createIndex("testSessionId", "testSessionId", { unique: false });
        store.createIndex("observationNumber", "observationNumber", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Checks whether GPS testing mode is currently enabled in development.
 * Defaults to false, and returns false in production builds.
 */
export function isGpsTestModeEnabled(): boolean {
  if (typeof window === "undefined") return false;
  if (!isDebugModeEnabled()) return false;
  try {
    return localStorage.getItem(GPS_TEST_MODE_KEY) === "true";
  } catch {
    return false;
  }
}

/**
 * Toggles GPS testing mode and generates a test session ID if turning ON for the first time.
 */
export function setGpsTestModeEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(GPS_TEST_MODE_KEY, enabled ? "true" : "false");
    if (enabled && !getStoredTestSessionId()) {
      createNewTestSessionId();
    }
  } catch (err) {
    console.error("Failed to set GPS test mode in localStorage:", err);
  }
}

/**
 * Returns current test session ID, creating one if not present.
 */
export function getStoredTestSessionId(): string {
  if (typeof window === "undefined") return "session_default";
  try {
    const existing = localStorage.getItem(GPS_TEST_SESSION_ID_KEY);
    if (existing) return existing;
    return createNewTestSessionId();
  } catch {
    return "session_fallback";
  }
}

export function createNewTestSessionId(): string {
  const now = new Date();
  const newId = `session_${now.getTime()}_${Math.random().toString(36).substring(2, 7)}`;
  const startTime = now.toISOString();
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(GPS_TEST_SESSION_ID_KEY, newId);
      localStorage.setItem(GPS_TEST_SESSION_START_KEY, startTime);
    } catch {
      // Ignore
    }
  }
  return newId;
}

/**
 * Returns the session creation timestamp in ISO format.
 * Preserves the original start time across page refreshes.
 */
export function getStoredTestSessionStartTime(): string {
  if (typeof window === "undefined") return new Date().toISOString();
  try {
    const existing = localStorage.getItem(GPS_TEST_SESSION_START_KEY);
    if (existing) return existing;
    const currentSessionId = getStoredTestSessionId();
    const match = currentSessionId.match(/^session_(\d+)_/);
    if (match) {
      const ts = parseInt(match[1], 10);
      if (!isNaN(ts) && ts > 1000000000000) {
        const derived = new Date(ts).toISOString();
        localStorage.setItem(GPS_TEST_SESSION_START_KEY, derived);
        return derived;
      }
    }
    const now = new Date().toISOString();
    localStorage.setItem(GPS_TEST_SESSION_START_KEY, now);
    return now;
  } catch {
    return new Date().toISOString();
  }
}

/**
 * Explicitly ends the test session and records session.endTime on the server.
 */
export async function endGpsTestSession(): Promise<void> {
  if (typeof window !== "undefined") {
    try {
      await fetch(getTelemetryApiUrl(), {
        method: "PATCH",
        headers: getTelemetryHeaders(),
        body: JSON.stringify({ action: "end_session" }),
      });
    } catch {
      // Ignore
    }
  }
}

/**
 * Gets the next sequential observation number across page refreshes.
 */
export async function getNextObservationNumber(): Promise<number> {
  let localSeq = 0;
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem(GPS_TEST_SEQ_KEY);
      if (stored) localSeq = parseInt(stored, 10) || 0;
    } catch {
      // Ignore
    }
  }

  let dbMax = 0;
  try {
    const observations = await getAllGpsTestObservations();
    if (observations.length > 0) {
      dbMax = Math.max(...observations.map((o) => o.observationNumber || 0));
    }
  } catch {
    // Fallback to localSeq
  }

  const next = Math.max(localSeq, dbMax) + 1;
  return next;
}

/**
 * Collects safe, publicly exposed browser and hardware parameters without additional permissions.
 */
export function collectDeviceTelemetry(): DeviceTelemetry {
  if (typeof window === "undefined") {
    return {
      userAgent: null,
      platform: null,
      screenWidth: null,
      screenHeight: null,
      devicePixelRatio: null,
      language: null,
    };
  }

  const nav = navigator as unknown as {
    userAgent?: string;
    userAgentData?: { platform?: string };
    platform?: string;
    language?: string;
  };

  return {
    userAgent: nav.userAgent || null,
    platform: nav.userAgentData?.platform || nav.platform || null,
    screenWidth: typeof window.screen !== "undefined" ? window.screen.width || null : null,
    screenHeight: typeof window.screen !== "undefined" ? window.screen.height || null : null,
    devicePixelRatio: window.devicePixelRatio || null,
    language: nav.language || null,
  };
}

/**
 * Collects browser network and online connection status.
 */
export function collectNetworkTelemetry(): NetworkTelemetry {
  if (typeof navigator === "undefined") {
    return {
      online: null,
      effectiveType: null,
      downlink: null,
      rtt: null,
      saveData: null,
    };
  }

  const nav = navigator as unknown as {
    onLine?: boolean;
    connection?: {
      effectiveType?: string;
      downlink?: number;
      rtt?: number;
      saveData?: boolean;
    };
  };

  const conn = nav.connection;

  return {
    online: typeof nav.onLine === "boolean" ? nav.onLine : null,
    effectiveType: conn?.effectiveType || null,
    downlink: typeof conn?.downlink === "number" ? conn.downlink : null,
    rtt: typeof conn?.rtt === "number" ? conn.rtt : null,
    saveData: typeof conn?.saveData === "boolean" ? conn.saveData : null,
  };
}

function getTelemetryApiUrl(): string {
  if (typeof window !== "undefined" && window.location && window.location.origin) {
    return `${window.location.origin}/api/dev/gps-telemetry`;
  }
  return "/api/dev/gps-telemetry";
}

export function getStoredResearchKey(): string | null {
  if (typeof window === "undefined") return process.env.RESEARCH_TELEMETRY_KEY || null;
  try {
    return (
      localStorage.getItem("civiclens_research_key") ||
      sessionStorage.getItem("civiclens_research_key") ||
      process.env.NEXT_PUBLIC_RESEARCH_KEY ||
      null
    );
  } catch {
    return null;
  }
}

export function setStoredResearchKey(key: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (key && key.trim().length > 0) {
      localStorage.setItem("civiclens_research_key", key.trim());
    } else {
      localStorage.removeItem("civiclens_research_key");
    }
  } catch {
    // Ignore
  }
}

export function getTelemetryHeaders(): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const key = getStoredResearchKey();
  if (key) {
    headers["x-research-key"] = key;
  }
  return headers;
}

/**
 * Calculates next sequential capture number scoped to (testBatchId, physicalPointLabel, movementCondition).
 * Only counts successful submissions, starting at 1.
 */
export async function getNextCaptureSequence(
  batchId: string | null,
  point: PhysicalPointLabel | null,
  condition: MovementCondition | null
): Promise<number> {
  if (!batchId || !point || !condition) return 1;

  let dbCount = 0;
  try {
    const all = await getAllGpsTestObservations();
    dbCount = all.filter(
      (o) =>
        o.testBatchId === batchId &&
        o.physicalPointLabel === point &&
        o.movementCondition === condition &&
        o.submissionSuccess === true
    ).length;
  } catch {
    dbCount = 0;
  }

  return dbCount + 1;
}

/**
 * Records one telemetry observation for a report submission attempt.
 */
export async function recordGpsTestObservation(params: {
  reportId: string | null;
  testingModeActiveAtCapture: boolean;
  testingModeActiveAtSubmission: boolean;
  physicalPointLabel?: PhysicalPointLabel | null;
  plannedOffsetMeters?: number | null;
  latitude: number | null;
  longitude: number | null;
  gpsAccuracyMeters: number | null;
  positionTimestamp: string | null;
  capturedAt: string | null;
  gpsAcquisitionStartTime: string | null;
  gpsAcquisitionEndTime: string | null;
  gpsAcquisitionDurationMs: number | null;
  locationStatus: string | null;
  locationSource: string | null;
  locationErrorMessage: string | null;
  reportCategory: string | null;
  submissionTimestamp: string;
  submissionSuccess: boolean;
  submissionError: string | null;
  locationMetadata: Record<string, unknown> | null;
  movementCondition?: MovementCondition | null;
  testBatchId?: string | null;
  physicalTargetId?: string | null;
  captureSequence?: number | null;
  approxMovementSteps?: number | null;
  movementDistanceEstimateMeters?: number | null;
  locationSnapshot?: CanonicalLocationSnapshot | null;
  isExplicitlyRefreshed?: boolean | null;
}): Promise<GpsTestObservation> {
  const observationNumber = await getNextObservationNumber();
  const testSessionId = getStoredTestSessionId();
  const observationId = `obs_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

  const selectedPoint =
    params.physicalPointLabel !== undefined
      ? params.physicalPointLabel
      : getSelectedPhysicalPoint();

  const plannedOffset =
    params.plannedOffsetMeters !== undefined
      ? params.plannedOffsetMeters
      : selectedPoint
      ? PHYSICAL_POINTS[selectedPoint]?.plannedOffsetMeters ?? null
      : null;

  // Resolve movement condition: required for active test mode
  let movementCondition: MovementCondition | null = null;
  if (params.movementCondition !== undefined) {
    movementCondition = params.movementCondition;
  } else if (params.testingModeActiveAtSubmission || params.testingModeActiveAtCapture) {
    movementCondition = getSelectedMovementCondition();
  }

  // Batch ID resolution: distinct per condition
  const testBatchId =
    params.testBatchId !== undefined
      ? params.testBatchId
      : movementCondition
      ? getTestBatchId(movementCondition)
      : null;

  // Physical target ID resolution: linked to point label
  const physicalTargetId =
    params.physicalTargetId !== undefined
      ? params.physicalTargetId
      : getPhysicalTargetId(selectedPoint);

  // Approximate steps resolution: strictly null for stationary, integer or null for walking
  let approxMovementSteps: number | null = null;
  if (movementCondition === "STATIONARY") {
    approxMovementSteps = null;
  } else if (movementCondition === "WALKING") {
    approxMovementSteps =
      params.approxMovementSteps !== undefined
        ? params.approxMovementSteps
        : getApproxMovementSteps();
  }

  const movementDistanceEstimateMeters =
    params.movementDistanceEstimateMeters !== undefined
      ? params.movementDistanceEstimateMeters
      : null;

  // Capture sequence resolution scoped to (batchId, selectedPoint, movementCondition)
  const captureSequence =
    params.captureSequence !== undefined && params.captureSequence !== null
      ? params.captureSequence
      : await getNextCaptureSequence(testBatchId, selectedPoint, movementCondition);

  const observation: GpsTestObservation = {
    observationNumber,
    observationId,
    testSessionId,
    physicalPointLabel: selectedPoint ?? null,
    plannedOffsetMeters: plannedOffset ?? null,
    reportId: params.reportId ?? null,
    testingModeActiveAtCapture: params.testingModeActiveAtCapture,
    testingModeActiveAtSubmission: params.testingModeActiveAtSubmission,
    latitude: params.latitude !== null && typeof params.latitude === "number" ? params.latitude : null,
    longitude: params.longitude !== null && typeof params.longitude === "number" ? params.longitude : null,
    gpsAccuracyMeters: params.gpsAccuracyMeters !== null && typeof params.gpsAccuracyMeters === "number" ? params.gpsAccuracyMeters : null,
    positionTimestamp: params.positionTimestamp ?? null,
    capturedAt: params.capturedAt ?? null,
    gpsAcquisitionStartTime: params.gpsAcquisitionStartTime ?? null,
    gpsAcquisitionEndTime: params.gpsAcquisitionEndTime ?? null,
    gpsAcquisitionDurationMs:
      params.gpsAcquisitionDurationMs !== null && typeof params.gpsAcquisitionDurationMs === "number"
        ? params.gpsAcquisitionDurationMs
        : null,
    locationStatus: params.locationStatus ?? null,
    locationSource: params.locationSource ?? null,
    locationErrorMessage: params.locationErrorMessage ?? null,
    device: collectDeviceTelemetry(),
    network: collectNetworkTelemetry(),
    environment: {
      nodeEnv: process.env.NODE_ENV || "development",
      clientOrigin: typeof window !== "undefined" ? window.location.origin : null,
      platform: typeof navigator !== "undefined" ? navigator.platform || null : null,
    },
    reportCategory: params.reportCategory ?? null,
    submissionTimestamp: params.submissionTimestamp,
    submissionSuccess: params.submissionSuccess,
    submissionError: params.submissionError ?? null,
    locationMetadata: params.locationMetadata ?? null,

    // Experimental Movement Condition Fields
    movementCondition: movementCondition ?? null,
    testBatchId: testBatchId ?? null,
    physicalTargetId: physicalTargetId ?? null,
    captureSequence: captureSequence ?? null,
    approxMovementSteps: approxMovementSteps ?? null,
    movementDistanceEstimateMeters: movementDistanceEstimateMeters ?? null,

    // Canonical Location Snapshot & Refreshed Status
    locationSnapshot: params.locationSnapshot ?? null,
    isExplicitlyRefreshed: params.isExplicitlyRefreshed ?? false,
  };

  // Update last recorded sequence number
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(GPS_TEST_SEQ_KEY, String(observationNumber));
    } catch {
      // Ignore
    }
  }

  // Associate report ID with test reports set
  if (params.reportId) {
    recordTestReportId(params.reportId);
  }

  // Automatically write observation to local development project JSON file
  if (typeof window !== "undefined") {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(getTelemetryApiUrl(), {
        method: "POST",
        headers: getTelemetryHeaders(),
        body: JSON.stringify({
          ...observation,
          sessionStartTime: getStoredTestSessionStartTime(),
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (typeof data.observationNumber === "number") {
          observation.observationNumber = data.observationNumber;
          try {
            localStorage.setItem(GPS_TEST_SEQ_KEY, String(data.observationNumber));
          } catch {
            // Ignore
          }
        }
      }
    } catch (telemetryErr) {
      console.warn(
        "[GPS Test Store] Telemetry server write failed (submission will continue normally):",
        telemetryErr
      );
    }
  }

  // Persist into IndexedDB as fallback
  try {
    const db = await openTestDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(observation);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error("[GPS Test Store] Failed to save observation into IndexedDB:", err);
    fallbackObservations.push(observation);
  }

  return observation;
}

/**
 * Returns all recorded GPS test observations, optionally filtered by session ID.
 */
export async function getAllGpsTestObservations(sessionId?: string): Promise<GpsTestObservation[]> {
  let observations: GpsTestObservation[] = [];
  try {
    const db = await openTestDB();
    observations = await new Promise<GpsTestObservation[]>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  } catch {
    observations = [...fallbackObservations];
  }

  // Merge any in-memory fallback observations not in IndexedDB
  fallbackObservations.forEach((fb) => {
    if (!observations.some((o) => o.observationId === fb.observationId)) {
      observations.push(fb);
    }
  });

  // Sort sequentially by observationNumber
  observations.sort((a, b) => a.observationNumber - b.observationNumber);

  if (sessionId) {
    return observations.filter((o) => o.testSessionId === sessionId);
  }
  return observations;
}

/**
 * Returns total count of observations in storage.
 */
export async function getGpsTestObservationsCount(sessionId?: string): Promise<number> {
  if (typeof window !== "undefined") {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1000);
      const res = await fetch(getTelemetryApiUrl(), {
        headers: getTelemetryHeaders(),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (typeof data.totalObservations === "number") {
          return data.totalObservations;
        }
      }
    } catch {
      // Fall through to IndexedDB
    }
  }

  const items = await getAllGpsTestObservations(sessionId);
  return items.length;
}

/**
 * Exports all observations for the current test session in valid JSON format.
 */
export async function exportGpsTestJson(
  sessionId?: string
): Promise<{ success: boolean; count: number; error?: string }> {
  try {
    const all = await getAllGpsTestObservations();
    const targetSessionId = sessionId || getStoredTestSessionId();
    const sessionObservations = all.filter((o) => o.testSessionId === targetSessionId);
    const observations = sessionObservations.length > 0 ? sessionObservations : all;

    if (observations.length === 0) {
      return { success: false, count: 0, error: "No GPS test observations recorded yet." };
    }

    const successfulSubmissions = observations.filter((o) => o.submissionSuccess).length;
    const failedSubmissions = observations.filter((o) => !o.submissionSuccess).length;
    const withValidGps = observations.filter((o) => o.latitude !== null && o.longitude !== null).length;
    const withoutGps = observations.length - withValidGps;

    const byCategory: Record<string, number> = {};
    observations.forEach((o) => {
      const cat = o.reportCategory || "unspecified";
      byCategory[cat] = (byCategory[cat] || 0) + 1;
    });

    const byCondition = {
      stationary: observations.filter((o) => o.movementCondition === "STATIONARY").length,
      walking: observations.filter((o) => o.movementCondition === "WALKING").length,
      unspecified: observations.filter((o) => !o.movementCondition).length,
    };

    const exportData: GpsTestExportSchema = {
      schemaVersion: "1.1.0",
      exportTimestamp: new Date().toISOString(),
      session: {
        testSessionId: targetSessionId,
        totalObservations: observations.length,
        successfulSubmissions,
        failedSubmissions,
        startTime: observations[0]?.submissionTimestamp || null,
        endTime: observations[observations.length - 1]?.submissionTimestamp || null,
        perPointCounts: {
          withValidGps,
          withoutGps,
          byCategory,
          byCondition,
        },
      },
      observations,
    };

    const jsonString = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `civiclens_gps_test_${targetSessionId}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return { success: true, count: observations.length };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[GPS Test Store] Export error:", err);
    return { success: false, count: 0, error: msg };
  }
}

/**
 * Checks if a report ID belongs to reports generated during testing mode.
 */
export function isTestReportId(reportId: string | null | undefined): boolean {
  if (!reportId || typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem(GPS_TEST_REPORT_IDS_KEY);
    if (!raw) return false;
    const ids = JSON.parse(raw);
    return Array.isArray(ids) && ids.includes(reportId);
  } catch {
    return false;
  }
}

/**
 * Records a report ID as a test report in localStorage.
 */
export function recordTestReportId(reportId: string): void {
  if (!reportId || typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(GPS_TEST_REPORT_IDS_KEY);
    const ids: string[] = raw ? JSON.parse(raw) : [];
    if (!ids.includes(reportId)) {
      ids.push(reportId);
      localStorage.setItem(GPS_TEST_REPORT_IDS_KEY, JSON.stringify(ids));
    }
  } catch {
    // Ignore
  }
}

/**
 * Helper to determine if a report should display the TEST DATA badge.
 */
export function isTestReport(report: { id?: string; isTestData?: boolean } | null | undefined): boolean {
  if (!report) return false;
  if (report.isTestData) return true;
  return isTestReportId(report.id);
}

/**
 * Clears all GPS test observations after explicit user confirmation.
 */
export async function clearGpsTestObservations(): Promise<boolean> {
  try {
    if (typeof window !== "undefined") {
      fetch(getTelemetryApiUrl(), { method: "DELETE" }).catch(() => {});
    }
    const db = await openTestDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    fallbackObservations.length = 0;
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem(GPS_TEST_SEQ_KEY);
        localStorage.removeItem(GPS_TEST_POINT_KEY);
        localStorage.removeItem(GPS_TEST_SESSION_START_KEY);
        createNewTestSessionId();
      } catch {
        // Ignore
      }
    }
    return true;
  } catch (err) {
    console.error("[GPS Test Store] Failed to clear observations:", err);
    return false;
  }
}
