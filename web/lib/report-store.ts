import { INITIAL_REPORTS } from "./constants";
import { Report, ImageOptimizationDiagnostics } from "@/types/report";
import { saveImageToIDB, getImageFromIDB } from "./image-store";
import { getActiveNetworkMode, recordBenchmarkEntry, BenchmarkReportEntry } from "./benchmark-session";
import { ReportSubmissionError } from "./errors";
import { recordTestReportId } from "./gps-test-store";

const STORAGE_KEY = "civiclens_reports_v0";

/**
 * Helper to fetch API baseUrl dynamically on client or server.
 */
function getApiUrl(path: string): string {
  if (typeof window !== "undefined") {
    return path; // relative request in browser
  }
  return process.env.API_BASE_URL || `http://127.0.0.1:3000${path}`;
}

/**
 * Reads report metadata array from localStorage (fast sync fallback / legacy cache).
 */
export function getStoredReports(): Report[] {
  if (typeof window === "undefined") {
    return INITIAL_REPORTS;
  }
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) {
      const parsed: Report[] = JSON.parse(data);
      return parsed.map((r) => ({
        ...r,
        positionTimestamp: r.positionTimestamp ?? null,
      }));
    }
  } catch (e) {
    console.error("Failed to read reports from localStorage cache", e);
  }
  return INITIAL_REPORTS;
}

let inFlightGetReportsPromise: Promise<Report[]> | null = null;

/**
 * Fetches all reports from the authoritative PostgreSQL database API.
 * Hydrates heavy photographic evidence from IndexedDB if stored as an IDB reference.
 * Deduplicates in-flight GET requests to eliminate redundant HTTP calls.
 */
export async function getStoredReportsWithImages(): Promise<Report[]> {
  if (inFlightGetReportsPromise) {
    return inFlightGetReportsPromise;
  }

  inFlightGetReportsPromise = (async () => {
    try {
      const res = await fetch(getApiUrl("/api/reports"), {
        headers: {
          Accept: "application/json",
          "ngrok-skip-browser-warning": "69420",
        },
        cache: "no-store",
      });

      if (res.ok) {
        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("application/json") && !contentType.includes("text/json")) {
          throw new Error("Server returned non-JSON response (likely HTML interstitial page).");
        }

        const dbReports: Report[] = await res.json();

        // Hydrate images safely across devices
        const resolved = await Promise.all(
          dbReports.map(async (report) => {
            if (typeof window !== "undefined") {
              const imageId = report.image && report.image.startsWith("idb:")
                ? report.image.replace("idb:", "")
                : report.id;

              const localDataUrl = await getImageFromIDB(imageId);
              if (localDataUrl) {
                return { ...report, image: localDataUrl };
              }

              // If report.image is a valid data URL from server, cache it locally
              if (report.image && report.image.startsWith("data:")) {
                saveImageToIDB(report.id, report.image).catch(() => {});
                return report;
              }

              // If report image reference isn't in local IDB, fetch single report image on demand
              if (report.image && (report.image.startsWith("idb:") || report.image.length < 100)) {
                try {
                  const singleRes = await fetch(getApiUrl(`/api/reports/${report.id}`), {
                    headers: {
                      Accept: "application/json",
                      "ngrok-skip-browser-warning": "69420",
                    },
                    cache: "no-store",
                  });
                  if (singleRes.ok) {
                    const singleReport: Report = await singleRes.json();
                    if (singleReport.image && singleReport.image.startsWith("data:")) {
                      saveImageToIDB(report.id, singleReport.image).catch(() => {});
                      return { ...report, image: singleReport.image };
                    }
                  }
                } catch {
                  // Fallback
                }
              }
            }
            return report;
          })
        );

        // Always synchronize metadata in localStorage with authoritative DB response (including empty array)
        if (typeof window !== "undefined") {
          try {
            const metadataOnly = resolved.map((r) => ({
              ...r,
              image: r.image && r.image.startsWith("data:") ? `idb:${r.id}` : (r.image || ""),
            }));
            localStorage.setItem(STORAGE_KEY, JSON.stringify(metadataOnly));
          } catch {
            // Ignore cache write error
          }
        }

        return resolved;
      }
    } catch (e) {
      if (typeof window === "undefined") {
        try {
          const { getAllReportsFromDb } = await import("./db/reports");
          return await getAllReportsFromDb();
        } catch {
          // Fall through to local cache
        }
      }
      console.warn("Failed to fetch reports from PostgreSQL API, falling back to local storage cache:", e);
    }

    // Fallback to local cache if server is unreachable
    const localReports = getStoredReports();
    if (typeof window === "undefined" || localReports.length === 0) {
      return localReports;
    }

    const resolved = await Promise.all(
      localReports.map(async (report) => {
        if (report.image.startsWith("idb:") || report.image.length < 100) {
          const imageId = report.image.replace("idb:", "") || report.id;
          const realDataUrl = await getImageFromIDB(imageId);
          if (realDataUrl) {
            return { ...report, image: realDataUrl };
          }
        }
        return report;
      })
    );

    return resolved;
  })();

  return inFlightGetReportsPromise.finally(() => {
    inFlightGetReportsPromise = null;
  });
}

/**
 * Saves report to PostgreSQL database via API endpoint.
 * Saves evidence image to IndexedDB locally to prevent QuotaExceededError while sending DB record.
 * Temporarily instrumented with second-level latency diagnostics.
 */
export async function saveStoredReport(newReport: Report): Promise<Report> {
  const submitStartedTimestamp = new Date().toISOString();

  // 1. Store photographic evidence in IndexedDB for fast local retrieval
  const t_idb_start = performance.now();
  if (typeof window !== "undefined" && newReport.image && newReport.image.startsWith("data:")) {
    try {
      await saveImageToIDB(newReport.id, newReport.image);
    } catch (err) {
      console.warn("Failed to save image to IndexedDB:", err);
    }
  }
  const t_idb_end = performance.now();
  const idbWriteMs = Math.round(t_idb_end - t_idb_start);

  // 2. Prepare payload & measure payload size
  const jsonBody = JSON.stringify(newReport);
  const payloadSizeKb = Math.round((jsonBody.length / 1024) * 100) / 100;

  // 3. Persist to authoritative PostgreSQL database
  const t_fetch_start = performance.now();
  let res: Response;
  try {
    res = await fetch(getApiUrl("/api/reports"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "ngrok-skip-browser-warning": "69420",
      },
      body: jsonBody,
    });
  } catch (fetchErr: unknown) {
    const t_fetch_end = performance.now();
    console.warn(
      `[saveStoredReport] Network-level fetch failed after ${Math.round(t_fetch_end - t_fetch_start)}ms:`,
      fetchErr
    );

    throw new ReportSubmissionError(
      "Submission failed — your report was not submitted. Check your internet connection and try again.",
      "NETWORK_UNAVAILABLE"
    );
  }

  const t_fetch_end = performance.now();
  const clientResponseReceivedTimestamp = new Date().toISOString();

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    const serverErrMsg = errData.error || `Server database submission failed with status ${res.status}`;
    console.warn(`[saveStoredReport] HTTP ${res.status} error response from server:`, serverErrMsg);

    throw new ReportSubmissionError(
      `Submission failed (${res.status}) — ${serverErrMsg}. Please try again.`,
      "HTTP_ERROR",
      res.status
    );
  }

  const resData = await res.json();
  const serverDiag = resData._serverDiagnostic || {};

  // Timing Calculations (Monotonic client clock: performance.now())
  const totalRoundTripMs = t_fetch_end - t_fetch_start;
  const totalRoundTripSec = Math.round((totalRoundTripMs / 1000) * 100) / 100;
  const serverProcessingMs = serverDiag.serverProcessingMs || 0;
  const dbInsertMs = serverDiag.dbInsertMs || 0;

  // Transport and buffer overhead (Client POST RTT minus Server execution).
  // NOTE: This cannot be labeled as pure network latency without acknowledging that
  // request-body reading on the server overlaps with client socket transmission,
  // and asymmetrical payload sizes (350KB upload vs 1KB response) mean client-to-server
  // transmission dominates over response return.
  const netRoundTripMs = Math.max(0, totalRoundTripMs - serverProcessingMs);
  const clientToServerSec = Math.round(((netRoundTripMs / 2) / 1000) * 100) / 100;
  const serverToClientSec = clientToServerSec;

  // GPS to Capture duration
  let gpsToCaptureSec: number | null = null;
  if (newReport.positionTimestamp && newReport.capturedAt) {
    const posTime = new Date(newReport.positionTimestamp).getTime();
    const capTime = new Date(newReport.capturedAt).getTime();
    if (!isNaN(posTime) && !isNaN(capTime)) {
      gpsToCaptureSec = Math.round(((capTime - posTime) / 1000) * 100) / 100;
    }
  }

  // Temporary UI update timestamp placeholder (finalized in UI component)
  const uiUpdatedTimestamp = new Date().toISOString();
  const t_ui_updated = performance.now();
  const uiUpdateMs = Math.round(t_ui_updated - t_fetch_end);

  const capTime = new Date(newReport.capturedAt).getTime();
  const uiTime = new Date(uiUpdatedTimestamp).getTime();
  const totalCaptureToUiSec = !isNaN(capTime) && !isNaN(uiTime)
    ? Math.round(((uiTime - capTime) / 1000) * 100) / 100
    : totalRoundTripSec;

  const diagnosticTiming = {
    positionTimestamp: newReport.positionTimestamp || null,
    capturedTimestamp: newReport.capturedAt,
    submitStartedTimestamp,
    serverReceivedTimestamp: serverDiag.serverReceivedTimestamp || submitStartedTimestamp,
    dbInsertStartedTimestamp: serverDiag.dbInsertStartedTimestamp || submitStartedTimestamp,
    dbInsertCompletedTimestamp: serverDiag.dbInsertCompletedTimestamp || submitStartedTimestamp,
    responseStartedTimestamp: serverDiag.responseStartedTimestamp || clientResponseReceivedTimestamp,
    clientResponseReceivedTimestamp,
    uiUpdatedTimestamp,

    gpsToCaptureSec,
    idbWriteMs,
    payloadSizeKb,
    clientToServerSec,
    dbInsertMs,
    serverProcessingMs,
    serverToClientSec,
    uiUpdateMs,
    totalRoundTripSec,
    totalCaptureToUiSec,

    serverTiming: serverDiag.serverTiming,
    imageOptimization: newReport.imageOptimization || newReport.evidenceMetadata?.imageOptimization,
  };

  // Attach diagnostic data to in-memory report object
  newReport.diagnosticTiming = diagnosticTiming;
  if (resData && typeof resData === "object") {
    resData.diagnosticTiming = diagnosticTiming;
  }

  console.log(`[LATENCY DIAGNOSTIC - FRONTEND] Report ${newReport.id}`);
  console.log(` - 1. positionTimestamp:               ${diagnosticTiming.positionTimestamp}`);
  console.log(` - 2. capturedTimestamp:               ${diagnosticTiming.capturedTimestamp}`);
  console.log(` - 3. submitStartedTimestamp:          ${diagnosticTiming.submitStartedTimestamp}`);
  console.log(` - 4. serverReceivedTimestamp:         ${diagnosticTiming.serverReceivedTimestamp}`);
  console.log(` - 5. dbInsertStartedTimestamp:        ${diagnosticTiming.dbInsertStartedTimestamp}`);
  console.log(` - 6. dbInsertCompletedTimestamp:      ${diagnosticTiming.dbInsertCompletedTimestamp}`);
  console.log(` - 7. responseStartedTimestamp:       ${diagnosticTiming.responseStartedTimestamp}`);
  console.log(` - 8. clientResponseReceivedTimestamp: ${diagnosticTiming.clientResponseReceivedTimestamp}`);
  console.log(` - 9. uiUpdatedTimestamp:              ${diagnosticTiming.uiUpdatedTimestamp}`);
  console.log(` --- PIPELINE DURATIONS ---`);
  console.log(` - GPS -> Capture:                     ${gpsToCaptureSec != null ? gpsToCaptureSec + 's' : 'N/A'}`);
  console.log(` - IndexedDB Image Write:              ${idbWriteMs} ms`);
  console.log(` - Request Payload Size:               ${payloadSizeKb} KB`);
  console.log(` - Client -> Server Est. Transit:      ${clientToServerSec}s`);
  console.log(` - PostgreSQL DB Insert Time:          ${dbInsertMs} ms`);
  console.log(` - Total Backend Server Processing:    ${serverProcessingMs} ms`);
  console.log(` - Server -> Client Est. Transit:      ${serverToClientSec}s`);
  console.log(` - Total HTTP Fetch Round-Trip:        ${totalRoundTripSec}s`);

  const isTestData = newReport.isTestData ?? (resData?.isTestData as boolean | undefined) ?? false;
  if (isTestData && newReport.id) {
    recordTestReportId(newReport.id);
  }

  const savedSingleReport: Report = {
    ...newReport,
    ...(typeof resData === "object" ? resData : {}),
    // Preserve local image string for immediate local UI confirmation rendering
    image: newReport.image,
    diagnosticTiming,
    isTestData,
  };

  // Record into STAGE 4 BENCHMARK Session Aggregator
  if (typeof window !== "undefined") {
    const imgOpt: Partial<ImageOptimizationDiagnostics> =
      newReport.imageOptimization || newReport.evidenceMetadata?.imageOptimization || {};
    const serverTiming = serverDiag.serverTiming || {};
    const netMode = getActiveNetworkMode();
    const estTransportMs = Math.max(0, totalRoundTripMs - serverProcessingMs);
    const optMs = imgOpt.processingMs || 0;
    const totalClientMs = optMs + idbWriteMs + totalRoundTripMs + uiUpdateMs;

    const benchmarkEntry: BenchmarkReportEntry = {
      reportId: newReport.id,
      networkMode: netMode,
      timestamp: newReport.submittedAt,
      originalSizeKb: imgOpt.originalSizeKb || 0,
      originalWidth: imgOpt.originalWidth || 0,
      originalHeight: imgOpt.originalHeight || 0,
      optimizedSizeKb: imgOpt.optimizedSizeKb || payloadSizeKb,
      optimizedWidth: imgOpt.optimizedWidth || 0,
      optimizedHeight: imgOpt.optimizedHeight || 0,
      compressionProfile: imgOpt.profileName || "BALANCED_1280",
      compressionRatio: imgOpt.compressionRatio || 1,
      optimizationMs: optMs,
      postRoundTripMs: totalRoundTripMs,
      responseDownloadMs: 0,
      localPersistenceMs: idbWriteMs,
      uiUpdateMs: uiUpdateMs,
      totalClientLatencyMs: totalClientMs,
      requestBodyReadMs: serverTiming.requestBodyReadMs || 0,
      jsonParseMs: serverTiming.jsonParseMs || 0,
      imageExtractionMs: serverTiming.imageExtractionMs || 0,
      validationMs: (serverTiming.imageValidationMs || 0) + (serverTiming.metadataValidationMs || 0) + (serverTiming.gpsValidationMs || 0),
      dbConnectionAcquireMs: serverTiming.dbConnectionAcquireMs || 0,
      dbQueryExecMs: serverTiming.dbQueryExecMs || dbInsertMs,
      serverProcessingMs: serverProcessingMs,
      estTransportMs: estTransportMs,
      serverContributionPct: totalRoundTripMs > 0 ? Math.round((serverProcessingMs / totalRoundTripMs) * 100) : 0,
      transportContributionPct: totalRoundTripMs > 0 ? Math.round((estTransportMs / totalRoundTripMs) * 100) : 0,
      rawDiagnostic: diagnosticTiming,
    };

    recordBenchmarkEntry(benchmarkEntry);
  }

  // Update local storage metadata cache directly without redundant GET fetch
  if (typeof window !== "undefined") {
    try {
      const existingMetadata = getStoredReports();
      const updatedList = [
        savedSingleReport,
        ...existingMetadata.filter((r) => r.id !== savedSingleReport.id),
      ].map((r) => ({
        ...r,
        image: r.image.startsWith("data:") ? `idb:${r.id}` : r.image,
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedList));
    } catch {
      // Ignore cache write error
    }
  }

  return savedSingleReport;
}

/**
 * Retrieves a single report by ID from authoritative PostgreSQL database API.
 */
export async function getReportByIdWithImage(id: string): Promise<Report | null> {
  try {
    const res = await fetch(getApiUrl(`/api/reports/${id}`), {
      headers: {
        Accept: "application/json",
        "ngrok-skip-browser-warning": "69420",
      },
      cache: "no-store",
    });

    if (res.status === 404) {
      // The server authoritatively confirmed this report does not exist.
      // Purge it from local cache if present, and do not resurrect it.
      if (typeof window !== "undefined") {
        try {
          const current = getStoredReports();
          const filtered = current.filter((r) => r.id !== id);
          if (filtered.length !== current.length) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
          }
        } catch {
          // Ignore cache write error
        }
      }
      return null;
    }

    if (res.ok) {
      const report: Report = await res.json();

      if (
        typeof window !== "undefined" &&
        report.image &&
        (report.image.startsWith("idb:") || report.image.length < 100)
      ) {
        const imageId = report.image.replace("idb:", "") || report.id;
        const realDataUrl = await getImageFromIDB(imageId);
        if (realDataUrl) {
          return { ...report, image: realDataUrl };
        }
      }
      return report;
    }
  } catch (e) {
    console.warn(`Failed to fetch report ${id} from API, checking local storage cache:`, e);
  }

  // Fallback to local storage cache ONLY when network request failed completely (offline)
  const reports = getStoredReports();
  const report = reports.find((r) => r.id === id);
  if (!report) return null;

  if (typeof window !== "undefined" && report.image && (report.image.startsWith("idb:") || report.image.length < 100)) {
    const imageId = report.image.replace("idb:", "") || report.id;
    const realDataUrl = await getImageFromIDB(imageId);
    if (realDataUrl) {
      return { ...report, image: realDataUrl };
    }
  }

  return report;
}

export async function getReportById(id: string): Promise<Report | null> {
  return getReportByIdWithImage(id);
}

/**
 * Explicitly clears the client-side report metadata cache in localStorage.
 */
export function clearLocalReportCache(): void {
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
}
