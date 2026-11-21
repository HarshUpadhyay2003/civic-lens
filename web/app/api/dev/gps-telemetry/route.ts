/**
 * CivicLens Clean — GPS Test Telemetry Local Persistence Route
 * Development-only endpoint for automatically logging GPS test mode observations to a local project JSON file.
 * Strictly writes to fixed path: web/.local-test-data/gps-test-session.json
 */

import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

// In-process write queue to serialize file writes and prevent concurrent file corruption
let writeQueue = Promise.resolve();

function queueTask<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.then(
    () => {},
    () => {}
  );
  return next;
}

/**
 * Returns fixed destination file path within project directory.
 * Never accepts any filesystem path from client.
 */
function getTargetFilePath(): string {
  const cwd = process.cwd();
  const rootDir = cwd.endsWith("web") ? cwd : path.join(cwd, "web");
  return path.join(rootDir, ".local-test-data", "gps-test-session.json");
}

export interface SessionSummary {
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
    byPoint: Record<string, number>;
    byCondition?: {
      stationary: number;
      walking: number;
      unspecified: number;
    };
  };
}

export interface TelemetryFileSchema {
  schemaVersion: "1.0.0" | "1.1.0";
  lastUpdated: string;
  session: SessionSummary;
  sessions?: Record<string, SessionSummary>;
  observations: Record<string, unknown>[];
}

/**
 * Sanitizes an observation record to strictly eliminate any Base64 image data,
 * auth tokens, secrets, or credential fields, and preserves float precision.
 */
function sanitizeObservation(raw: Record<string, unknown>, seqNumber: number): Record<string, unknown> {
  const clean: Record<string, unknown> = {};

  clean.observationNumber = seqNumber;
  clean.observationId = typeof raw.observationId === "string" ? raw.observationId : `obs_${Date.now()}`;
  clean.testSessionId = typeof raw.testSessionId === "string" ? raw.testSessionId : "session_unknown";
  clean.physicalPointLabel = typeof raw.physicalPointLabel === "string" ? raw.physicalPointLabel : null;
  clean.plannedOffsetMeters = typeof raw.plannedOffsetMeters === "number" ? raw.plannedOffsetMeters : null;
  clean.reportId = typeof raw.reportId === "string" ? raw.reportId : null;

  // Preserve coordinate float precision without rounding
  clean.latitude = typeof raw.latitude === "number" && !isNaN(raw.latitude) ? raw.latitude : null;
  clean.longitude = typeof raw.longitude === "number" && !isNaN(raw.longitude) ? raw.longitude : null;
  clean.gpsAccuracyMeters =
    typeof raw.gpsAccuracyMeters === "number" && !isNaN(raw.gpsAccuracyMeters) ? raw.gpsAccuracyMeters : null;

  clean.positionTimestamp = typeof raw.positionTimestamp === "string" ? raw.positionTimestamp : null;
  clean.capturedAt = typeof raw.capturedAt === "string" ? raw.capturedAt : null;
  clean.gpsAcquisitionStartTime =
    typeof raw.gpsAcquisitionStartTime === "string" ? raw.gpsAcquisitionStartTime : null;
  clean.gpsAcquisitionEndTime =
    typeof raw.gpsAcquisitionEndTime === "string" ? raw.gpsAcquisitionEndTime : null;
  clean.gpsAcquisitionDurationMs =
    typeof raw.gpsAcquisitionDurationMs === "number" && !isNaN(raw.gpsAcquisitionDurationMs)
      ? raw.gpsAcquisitionDurationMs
      : null;

  clean.locationStatus = typeof raw.locationStatus === "string" ? raw.locationStatus : null;
  clean.locationSource = typeof raw.locationSource === "string" ? raw.locationSource : null;
  clean.locationErrorMessage = typeof raw.locationErrorMessage === "string" ? raw.locationErrorMessage : null;

  // Device telemetry
  const rawDev = (raw.device && typeof raw.device === "object" ? raw.device : {}) as Record<string, unknown>;
  clean.device = {
    userAgent: typeof rawDev.userAgent === "string" ? rawDev.userAgent : null,
    platform: typeof rawDev.platform === "string" ? rawDev.platform : null,
    screenWidth: typeof rawDev.screenWidth === "number" ? rawDev.screenWidth : null,
    screenHeight: typeof rawDev.screenHeight === "number" ? rawDev.screenHeight : null,
    devicePixelRatio: typeof rawDev.devicePixelRatio === "number" ? rawDev.devicePixelRatio : null,
    language: typeof rawDev.language === "string" ? rawDev.language : null,
  };

  // Network telemetry
  const rawNet = (raw.network && typeof raw.network === "object" ? raw.network : {}) as Record<string, unknown>;
  clean.network = {
    online: typeof rawNet.online === "boolean" ? rawNet.online : null,
    effectiveType: typeof rawNet.effectiveType === "string" ? rawNet.effectiveType : null,
    downlink: typeof rawNet.downlink === "number" ? rawNet.downlink : null,
    rtt: typeof rawNet.rtt === "number" ? rawNet.rtt : null,
    saveData: typeof rawNet.saveData === "boolean" ? rawNet.saveData : null,
  };

  // Environment
  const rawEnv = (raw.environment && typeof raw.environment === "object" ? raw.environment : {}) as Record<
    string,
    unknown
  >;
  clean.environment = {
    nodeEnv: process.env.NODE_ENV || "development",
    clientOrigin: typeof rawEnv.clientOrigin === "string" ? rawEnv.clientOrigin : null,
    platform: typeof rawEnv.platform === "string" ? rawEnv.platform : null,
  };

  clean.reportCategory = typeof raw.reportCategory === "string" ? raw.reportCategory : null;
  clean.submissionTimestamp =
    typeof raw.submissionTimestamp === "string" ? raw.submissionTimestamp : new Date().toISOString();
  clean.submissionSuccess = typeof raw.submissionSuccess === "boolean" ? raw.submissionSuccess : false;
  clean.submissionError = typeof raw.submissionError === "string" ? raw.submissionError : null;
  clean.testingModeActiveAtCapture =
    typeof raw.testingModeActiveAtCapture === "boolean" ? raw.testingModeActiveAtCapture : true;
  clean.testingModeActiveAtSubmission =
    typeof raw.testingModeActiveAtSubmission === "boolean" ? raw.testingModeActiveAtSubmission : true;

  // Sanitize locationMetadata: remove any sensitive/image keys
  if (raw.locationMetadata && typeof raw.locationMetadata === "object") {
    const cleanMeta: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(raw.locationMetadata)) {
      const lower = key.toLowerCase();
      if (
        lower.includes("image") ||
        lower.includes("photo") ||
        lower.includes("base64") ||
        lower.includes("token") ||
        lower.includes("auth") ||
        lower.includes("password") ||
        lower.includes("secret")
      ) {
        continue;
      }
      if (typeof value === "string" && value.startsWith("data:image")) {
        continue;
      }
      cleanMeta[key] = value;
    }
    clean.locationMetadata = Object.keys(cleanMeta).length > 0 ? cleanMeta : null;
  } else {
    clean.locationMetadata = null;
  }

  // Field Experiment Telemetry (v1.1.0)
  if (raw.movementCondition === "STATIONARY" || raw.movementCondition === "WALKING") {
    clean.movementCondition = raw.movementCondition;
  } else {
    clean.movementCondition = null;
  }

  clean.testBatchId =
    typeof raw.testBatchId === "string" && raw.testBatchId.trim().length > 0
      ? raw.testBatchId.trim()
      : null;

  if (typeof raw.physicalTargetId === "string" && raw.physicalTargetId.trim().length > 0) {
    clean.physicalTargetId = raw.physicalTargetId.trim();
  } else if (clean.physicalPointLabel && typeof clean.physicalPointLabel === "string") {
    clean.physicalTargetId = `TARGET_${clean.physicalPointLabel}`;
  } else {
    clean.physicalTargetId = null;
  }

  clean.captureSequence =
    typeof raw.captureSequence === "number" && !isNaN(raw.captureSequence) && raw.captureSequence > 0
      ? Math.floor(raw.captureSequence)
      : null;

  // approxMovementSteps: strictly null for STATIONARY, integer or null for WALKING
  if (clean.movementCondition === "STATIONARY") {
    clean.approxMovementSteps = null;
  } else if (clean.movementCondition === "WALKING") {
    clean.approxMovementSteps =
      typeof raw.approxMovementSteps === "number" && !isNaN(raw.approxMovementSteps) && raw.approxMovementSteps > 0
        ? Math.floor(raw.approxMovementSteps)
        : null;
  } else {
    clean.approxMovementSteps = null;
  }

  clean.movementDistanceEstimateMeters =
    typeof raw.movementDistanceEstimateMeters === "number" && !isNaN(raw.movementDistanceEstimateMeters)
      ? raw.movementDistanceEstimateMeters
      : null;

  // Immutable Location Snapshot & Explicit Refresh Telemetry
  if (raw.locationSnapshot && typeof raw.locationSnapshot === "object") {
    const snap = raw.locationSnapshot as Record<string, unknown>;
    clean.locationSnapshot = {
      latitude: typeof snap.latitude === "number" && !isNaN(snap.latitude) ? snap.latitude : null,
      longitude: typeof snap.longitude === "number" && !isNaN(snap.longitude) ? snap.longitude : null,
      gpsAccuracyMeters: typeof snap.gpsAccuracyMeters === "number" && !isNaN(snap.gpsAccuracyMeters) ? snap.gpsAccuracyMeters : null,
      positionTimestamp: typeof snap.positionTimestamp === "string" ? snap.positionTimestamp : null,
      locationStatus: typeof snap.locationStatus === "string" ? snap.locationStatus : null,
      locationSource: typeof snap.locationSource === "string" ? snap.locationSource : null,
      acquisitionStartTime: typeof snap.acquisitionStartTime === "string" ? snap.acquisitionStartTime : null,
      acquisitionEndTime: typeof snap.acquisitionEndTime === "string" ? snap.acquisitionEndTime : null,
      acquisitionDurationMs: typeof snap.acquisitionDurationMs === "number" && !isNaN(snap.acquisitionDurationMs) ? snap.acquisitionDurationMs : null,
      isExplicitlyRefreshed: typeof snap.isExplicitlyRefreshed === "boolean" ? snap.isExplicitlyRefreshed : false,
      refreshedAt: typeof snap.refreshedAt === "string" ? snap.refreshedAt : null,
    };
  } else {
    clean.locationSnapshot = null;
  }

  clean.isExplicitlyRefreshed = typeof raw.isExplicitlyRefreshed === "boolean" ? raw.isExplicitlyRefreshed : false;

  return clean;
}

/**
 * Safely writes telemetry file atomically using a temporary file and rename.
 */
async function atomicWriteFile(filePath: string, data: TelemetryFileSchema): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.promises.mkdir(dir, { recursive: true });

  const tempPath = `${filePath}.${Date.now()}.${Math.random().toString(36).substring(2, 6)}.tmp`;
  const content = JSON.stringify(data, null, 2);

  await fs.promises.writeFile(tempPath, content, "utf8");

  try {
    await fs.promises.rename(tempPath, filePath);
  } catch {
    // Windows rename fallback if target is temporarily locked
    await fs.promises.copyFile(tempPath, filePath);
    await fs.promises.unlink(tempPath).catch(() => {});
  }
}

/**
 * Extracts session start timestamp from session ID if patterned as session_<epochMs>_<rand>.
 */
function extractStartTimeFromSessionId(sessionId?: string | null): string | null {
  if (!sessionId) return null;
  const match = sessionId.match(/^session_(\d+)_/);
  if (match) {
    const ts = parseInt(match[1], 10);
    if (!isNaN(ts) && ts > 1000000000000) {
      return new Date(ts).toISOString();
    }
  }
  return null;
}

/**
 * Reads existing telemetry file or initializes default structure.
 */
async function readOrCreateFile(
  filePath: string,
  initialSessionId?: string,
  initialSessionStartTime?: string | null
): Promise<TelemetryFileSchema> {
  try {
    if (fs.existsSync(filePath)) {
      const content = await fs.promises.readFile(filePath, "utf8");
      const parsed = JSON.parse(content);
      if (
        parsed &&
        (parsed.schemaVersion === "1.0.0" || parsed.schemaVersion === "1.1.0") &&
        Array.isArray(parsed.observations)
      ) {
        return parsed as TelemetryFileSchema;
      }
    }
  } catch (err) {
    console.warn("[GPS Telemetry API] Existing file unreadable or invalid, initializing fresh structure:", err);
  }

  const nowIso = new Date().toISOString();
  const targetSessionId = initialSessionId || "session_default";
  const determinedStartTime =
    initialSessionStartTime ||
    extractStartTimeFromSessionId(targetSessionId) ||
    nowIso;

  const defaultSummary: SessionSummary = {
    testSessionId: targetSessionId,
    totalObservations: 0,
    successfulSubmissions: 0,
    failedSubmissions: 0,
    startTime: determinedStartTime,
    endTime: null,
    perPointCounts: {
      withValidGps: 0,
      withoutGps: 0,
      byCategory: {},
      byPoint: {},
      byCondition: {
        stationary: 0,
        walking: 0,
        unspecified: 0,
      },
    },
  };

  return {
    schemaVersion: "1.1.0",
    lastUpdated: nowIso,
    session: defaultSummary,
    sessions: {
      [targetSessionId]: defaultSummary,
    },
    observations: [],
  };
}

/**
 * Builds an aggregated session summary strictly for the given session ID and its observations.
 */
function buildSessionSummary(
  sessionId: string,
  sessionObs: Record<string, unknown>[],
  existingSummary?: SessionSummary | null,
  candidateStartTime?: string | null
): SessionSummary {
  const successful = sessionObs.filter((o) => o.submissionSuccess === true).length;
  const failed = sessionObs.filter((o) => o.submissionSuccess === false).length;
  const withValidGps = sessionObs.filter(
    (o) => typeof o.latitude === "number" && typeof o.longitude === "number"
  ).length;
  const withoutGps = sessionObs.length - withValidGps;

  const byCategory: Record<string, number> = {};
  const byPoint: Record<string, number> = {};
  const byCondition = {
    stationary: sessionObs.filter((o) => o.movementCondition === "STATIONARY").length,
    walking: sessionObs.filter((o) => o.movementCondition === "WALKING").length,
    unspecified: sessionObs.filter((o) => !o.movementCondition).length,
  };

  for (const o of sessionObs) {
    const cat = (o.reportCategory as string) || "unspecified";
    byCategory[cat] = (byCategory[cat] || 0) + 1;

    if (o.physicalPointLabel && typeof o.physicalPointLabel === "string") {
      byPoint[o.physicalPointLabel] = (byPoint[o.physicalPointLabel] || 0) + 1;
    }
  }

  let startTime = existingSummary?.startTime || null;
  if (!startTime) {
    startTime =
      candidateStartTime ||
      extractStartTimeFromSessionId(sessionId) ||
      (sessionObs[0]?.gpsAcquisitionStartTime as string) ||
      (sessionObs[0]?.capturedAt as string) ||
      new Date().toISOString();
  }

  return {
    testSessionId: sessionId,
    totalObservations: sessionObs.length,
    successfulSubmissions: successful,
    failedSubmissions: failed,
    startTime,
    endTime: existingSummary?.endTime ?? null,
    perPointCounts: {
      withValidGps,
      withoutGps,
      byCategory,
      byPoint,
      byCondition,
    },
  };
}

/**
 * Recalculates session summary statistics.
 * Aggregates statistics per session ID to ensure header session and historical sessions
 * are internally consistent without mutating past observation records.
 */
function recalculateSessionStats(
  fileData: TelemetryFileSchema,
  latestSessionId: string,
  candidateStartTime?: string | null
): void {
  const allObs = fileData.observations;
  const existingSessions = fileData.sessions || {};
  const sessionsMap: Record<string, SessionSummary> = {};

  // Group observations strictly by their actual testSessionId
  const obsBySession = new Map<string, Record<string, unknown>[]>();
  for (const o of allObs) {
    const sId = (o.testSessionId as string) || "session_unknown";
    const list = obsBySession.get(sId) || [];
    list.push(o);
    obsBySession.set(sId, list);
  }

  // Ensure latestSessionId is tracked even if observations are empty
  if (!obsBySession.has(latestSessionId)) {
    obsBySession.set(latestSessionId, []);
  }

  // Build isolated, accurate summary for every session in the file
  for (const [sId, sObs] of obsBySession.entries()) {
    const existing = existingSessions[sId] || (fileData.session?.testSessionId === sId ? fileData.session : null);
    const sCandidateStart = sId === latestSessionId ? candidateStartTime : null;
    sessionsMap[sId] = buildSessionSummary(sId, sObs, existing, sCandidateStart);
  }

  fileData.lastUpdated = new Date().toISOString();
  fileData.sessions = sessionsMap;
  fileData.session =
    sessionsMap[latestSessionId] ||
    buildSessionSummary(latestSessionId, [], null, candidateStartTime);
}

function checkAuth(req: NextRequest): { status: number; error: string } | null {
  const configuredKey = process.env.RESEARCH_TELEMETRY_KEY;

  const headerKey = req.headers.get("x-research-key");
  const authHeader = req.headers.get("authorization");
  let bearerKey: string | null = null;
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    bearerKey = authHeader.substring(7).trim();
  }
  const providedKey = headerKey || bearerKey;

  // 1. If key is configured in environment (e.g. hosted test, staging, or production research), require exact match
  if (configuredKey && configuredKey.trim().length > 0) {
    if (!providedKey || providedKey !== configuredKey.trim()) {
      return {
        status: 401,
        error: "Unauthorized: Invalid or missing research telemetry key.",
      };
    }
    return null;
  }

  // 2. If no key configured: block in production builds
  if (process.env.NODE_ENV === "production") {
    return {
      status: 403,
      error: "GPS telemetry recording is strictly disabled in production builds.",
    };
  }

  // 3. In development environments without configured key, allow local researcher workflow
  return null;
}

export async function POST(req: NextRequest) {
  // 1. Authentication & environment gating
  const authError = checkAuth(req);
  if (authError) {
    return NextResponse.json({ error: authError.error }, { status: authError.status });
  }

  // 2. Size limit check (max 64KB)
  const contentLength = req.headers.get("content-length");
  if (contentLength && parseInt(contentLength, 10) > 65536) {
    return NextResponse.json({ error: "Telemetry payload exceeds size limit (64KB)." }, { status: 413 });
  }

  try {
    const body = await req.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const targetPath = getTargetFilePath();

    // 3. Queue write operation to guarantee concurrency safety
    const result = await queueTask(async () => {
      const candidateStartTime =
        typeof body.sessionStartTime === "string" ? body.sessionStartTime : null;
      const fileData = await readOrCreateFile(targetPath, body.testSessionId, candidateStartTime);

      // Check if observation is already present (idempotency by observationId)
      const existingIdx = fileData.observations.findIndex(
        (o) => o.observationId === body.observationId
      );

      const seqNumber =
        existingIdx >= 0
          ? (fileData.observations[existingIdx].observationNumber as number)
          : fileData.observations.length + 1;

      const cleanObs = sanitizeObservation(body, seqNumber);

      if (existingIdx >= 0) {
        fileData.observations[existingIdx] = cleanObs;
      } else {
        fileData.observations.push(cleanObs);
      }

      fileData.schemaVersion = "1.1.0";
      recalculateSessionStats(fileData, cleanObs.testSessionId as string, candidateStartTime);
      await atomicWriteFile(targetPath, fileData);

      return {
        success: true,
        observationNumber: seqNumber,
        observationId: cleanObs.observationId,
        totalObservations: fileData.observations.length,
        outputFilePath: targetPath,
      };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[GPS Telemetry API] Error recording observation:", err);
    return NextResponse.json(
      { error: "Failed to persist GPS telemetry observation.", details: msg },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const authError = checkAuth(req);
  if (authError) {
    return NextResponse.json({ error: authError.error }, { status: authError.status });
  }

  try {
    const body = await req.json();
    const targetPath = getTargetFilePath();

    const result = await queueTask(async () => {
      const fileData = await readOrCreateFile(targetPath);
      if (body.action === "end_session") {
        const nowIso = new Date().toISOString();
        fileData.session.endTime = nowIso;
        if (fileData.sessions && fileData.session.testSessionId && fileData.sessions[fileData.session.testSessionId]) {
          fileData.sessions[fileData.session.testSessionId].endTime = nowIso;
        }
        fileData.lastUpdated = nowIso;
        await atomicWriteFile(targetPath, fileData);
      }
      return fileData.session;
    });

    return NextResponse.json({ success: true, session: result });
  } catch (err) {
    return NextResponse.json(
      { error: "Could not update telemetry session.", details: String(err) },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const authError = checkAuth(req);
  if (authError) {
    return NextResponse.json({ error: authError.error }, { status: authError.status });
  }

  const { searchParams } = new URL(req.url);
  const includeFull = searchParams.get("full") === "true";
  const targetPath = getTargetFilePath();

  try {
    const fileData = await readOrCreateFile(targetPath);
    if (includeFull) {
      return NextResponse.json(fileData);
    }
    return NextResponse.json({
      success: true,
      exists: fs.existsSync(targetPath),
      outputFilePath: targetPath,
      session: fileData.session,
      totalObservations: fileData.observations.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Could not read telemetry file.", details: String(err) },
      { status: 500 }
    );
  }
}

export async function DELETE(req?: NextRequest) {
  if (req) {
    const authError = checkAuth(req);
    if (authError) {
      return NextResponse.json({ error: authError.error }, { status: authError.status });
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Disabled in production." }, { status: 403 });
  }

  const targetPath = getTargetFilePath();

  try {
    await queueTask(async () => {
      if (fs.existsSync(targetPath)) {
        await fs.promises.unlink(targetPath);
      }
    });
    return NextResponse.json({ success: true, message: "Cleared local GPS telemetry file." });
  } catch (err) {
    return NextResponse.json(
      { error: "Could not clear telemetry file.", details: String(err) },
      { status: 500 }
    );
  }
}
