// STAGE 4 BENCHMARK — TEMPORARY BENCHMARK SESSION INSTRUMENTATION
import { ImageOptimizationDiagnostics, LatencyDiagnostic, ServerStageTiming } from "@/types/report";

export type NetworkMode = "WIFI_HTTP" | "NGROK_HTTPS" | "UNKNOWN";

const NETWORK_MODE_STORAGE_KEY = "civiclens_benchmark_network_mode";

/**
 * Gets currently active Network Mode from localStorage (defaults to WIFI_HTTP).
 */
export function getActiveNetworkMode(): NetworkMode {
  if (typeof window !== "undefined") {
    try {
      const mode = localStorage.getItem(NETWORK_MODE_STORAGE_KEY) as NetworkMode;
      if (mode === "WIFI_HTTP" || mode === "NGROK_HTTPS") {
        return mode;
      }
    } catch {
      // Fallback
    }
  }
  return "WIFI_HTTP";
}

/**
 * Sets active Network Mode in localStorage.
 */
export function setActiveNetworkMode(mode: NetworkMode): void {
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(NETWORK_MODE_STORAGE_KEY, mode);
    } catch (e) {
      console.warn("Failed to set Network Mode in localStorage", e);
    }
  }
}

export interface ClientTimestamps {
  T0_userTapSubmit: number; // performance.now()
  T1_subPrepStart: number;
  T2_imgOptStart: number;
  T3_imgOptEnd: number;
  T4_postReqStart: number;
  T5_postRespHeaders: number;
  T6_postBodyReadEnd: number;
  T7_idbPersistEnd: number;
  T8_uiUpdatedEnd: number;
}

export interface BenchmarkReportEntry {
  reportId: string;
  networkMode: NetworkMode;
  timestamp: string;
  
  // Image metadata
  originalSizeKb: number;
  originalWidth: number;
  originalHeight: number;
  optimizedSizeKb: number;
  optimizedWidth: number;
  optimizedHeight: number;
  compressionProfile: string;
  compressionRatio: number;

  // Client Monotonic Durations (ms)
  optimizationMs: number;        // T3 - T2 (Canvas image compression)
  postRoundTripMs: number;       // T6 - T4 (Client HTTP POST dispatch to response body consumed)
  responseDownloadMs: number;    // T6 - T5 (Response stream read)
  localPersistenceMs: number;    // T7 - T6 (IndexedDB write)
  uiUpdateMs: number;            // T8 - T7 (React state dispatch & render)
  totalClientLatencyMs: number;  // T8 - T0 (End-to-end user perceived latency)

  // Server Monotonic Durations (ms)
  requestBodyReadMs: number;     // Overlapping stage: server reading request stream while network buffers
  jsonParseMs: number;
  imageExtractionMs: number;
  validationMs: number;
  dbConnectionAcquireMs: number;
  dbQueryExecMs: number;
  serverProcessingMs: number;   // Total server-side execution from request entry to response return

  // Derived Latency Analysis (Distinguishing client round-trip from server execution)
  // NOTE: estTransportAndBufferingMs is (postRoundTripMs - serverProcessingMs). This cannot be labeled
  // as "pure network latency" because request body reading overlaps with transport transit, and
  // client vs server clocks operate in distinct execution environments.
  estTransportMs: number;
  serverContributionPct: number;
  transportContributionPct: number;

  // Full raw diagnostic
  rawDiagnostic?: LatencyDiagnostic;
  clientTimestamps?: ClientTimestamps;
}

// In-Memory Session Storage
const sessionBenchmarkEntries: BenchmarkReportEntry[] = [];

/**
 * Record a report submission into the benchmark session.
 */
export function recordBenchmarkEntry(entry: BenchmarkReportEntry): void {
  sessionBenchmarkEntries.push(entry);
  console.log(`[STAGE 4 BENCHMARK] Recorded entry for ${entry.reportId} (${entry.networkMode})`);
  printReportConsoleSummary(entry);
}

/**
 * Returns all recorded entries in current benchmark session.
 */
export function getBenchmarkEntries(): BenchmarkReportEntry[] {
  return [...sessionBenchmarkEntries];
}

/**
 * Clears current benchmark session entries.
 */
export function clearBenchmarkSession(): void {
  sessionBenchmarkEntries.length = 0;
  console.log("[STAGE 4 BENCHMARK] Cleared benchmark session entries.");
}

/**
 * Prints a complete formatted terminal log for a single report submission.
 */
export function printReportConsoleSummary(entry: BenchmarkReportEntry): void {
  const line = "============================================================";
  console.log(line);
  console.log(`CIVICLENS LATENCY BENCHMARK`);
  console.log(line);
  console.log(`Report ID:    ${entry.reportId}`);
  console.log(`Mode:         ${entry.networkMode}`);
  console.log(`Timestamp:    ${entry.timestamp}`);
  console.log(``);
  console.log(`IMAGE`);
  console.log(`Original:     ${(entry.originalSizeKb / 1024).toFixed(2)} MB (${entry.originalSizeKb} KB)`);
  console.log(`Optimized:    ${entry.optimizedSizeKb} KB`);
  console.log(`Dimensions:   ${entry.originalWidth}x${entry.originalHeight} → ${entry.optimizedWidth}x${entry.optimizedHeight}`);
  console.log(`Compression:  ${entry.compressionRatio.toFixed(1)}x`);
  console.log(`Profile:      ${entry.compressionProfile}`);
  console.log(``);
  console.log(`CLIENT`);
  console.log(`Optimization:       ${Math.round(entry.optimizationMs)} ms`);
  console.log(`POST round trip:   ${Math.round(entry.postRoundTripMs)} ms`);
  console.log(`Local persistence:  ${Math.round(entry.localPersistenceMs)} ms`);
  console.log(`UI update:          ${Math.round(entry.uiUpdateMs)} ms`);
  console.log(`TOTAL CLIENT:      ${Math.round(entry.totalClientLatencyMs)} ms`);
  console.log(``);
  console.log(`SERVER`);
  console.log(`Request read:       ${Math.round(entry.requestBodyReadMs)} ms`);
  console.log(`JSON parse:         ${Math.round(entry.jsonParseMs)} ms`);
  console.log(`Validation:         ${Math.round(entry.validationMs)} ms`);
  console.log(`DB connection:      ${Math.round(entry.dbConnectionAcquireMs)} ms`);
  console.log(`PostGIS insert:     ${Math.round(entry.dbQueryExecMs)} ms`);
  console.log(`Server total:       ${Math.round(entry.serverProcessingMs)} ms`);
  console.log(``);
  console.log(`DERIVED (Cross-Stage Boundary Analysis)`);
  console.log(`Est. transport & buffer overhead:   ${Math.round(entry.estTransportMs)} ms (POST RTT - Server processing)`);
  console.log(`Server contribution to POST:        ${entry.serverContributionPct.toFixed(1)}%`);
  console.log(`Transport/buffer share of POST:     ${entry.transportContributionPct.toFixed(1)}%`);
  console.log(line);
}

export interface GroupStats {
  count: number;
  avgClientTotalMs: number;
  minClientTotalMs: number;
  maxClientTotalMs: number;
  avgPostMs: number;
  avgServerMs: number;
  avgDbMs: number;
  avgOptimizedPayloadKb: number;
  avgOptimizationMs: number;
}

export interface SessionSummaryResult {
  wifiStats: GroupStats | null;
  ngrokStats: GroupStats | null;
  ngrokVsWifiOverheadMs: number | null;
  ngrokVsWifiOverheadPct: number | null;
  endToEndDiffMs: number | null;
  largestBottleneck: string;
}

function computeGroupStats(entries: BenchmarkReportEntry[]): GroupStats | null {
  if (entries.length === 0) return null;
  const count = entries.length;

  const totalClient = entries.reduce((acc, e) => acc + e.totalClientLatencyMs, 0);
  const minClient = Math.min(...entries.map((e) => e.totalClientLatencyMs));
  const maxClient = Math.max(...entries.map((e) => e.totalClientLatencyMs));
  const totalPost = entries.reduce((acc, e) => acc + e.postRoundTripMs, 0);
  const totalServer = entries.reduce((acc, e) => acc + e.serverProcessingMs, 0);
  const totalDb = entries.reduce((acc, e) => acc + e.dbQueryExecMs, 0);
  const totalPayload = entries.reduce((acc, e) => acc + e.optimizedSizeKb, 0);
  const totalOpt = entries.reduce((acc, e) => acc + e.optimizationMs, 0);

  return {
    count,
    avgClientTotalMs: Math.round(totalClient / count),
    minClientTotalMs: Math.round(minClient),
    maxClientTotalMs: Math.round(maxClient),
    avgPostMs: Math.round(totalPost / count),
    avgServerMs: Math.round(totalServer / count),
    avgDbMs: Math.round(totalDb / count),
    avgOptimizedPayloadKb: Math.round((totalPayload / count) * 10) / 10,
    avgOptimizationMs: Math.round(totalOpt / count),
  };
}

/**
 * Calculates session-wide benchmark statistics comparing WIFI_HTTP vs NGROK_HTTPS.
 */
export function generateBenchmarkSessionSummary(): SessionSummaryResult {
  const wifiEntries = sessionBenchmarkEntries.filter((e) => e.networkMode === "WIFI_HTTP");
  const ngrokEntries = sessionBenchmarkEntries.filter((e) => e.networkMode === "NGROK_HTTPS");

  const wifiStats = computeGroupStats(wifiEntries);
  const ngrokStats = computeGroupStats(ngrokEntries);

  let ngrokVsWifiOverheadMs: number | null = null;
  let ngrokVsWifiOverheadPct: number | null = null;
  let endToEndDiffMs: number | null = null;

  if (wifiStats && ngrokStats) {
    ngrokVsWifiOverheadMs = ngrokStats.avgPostMs - wifiStats.avgPostMs;
    ngrokVsWifiOverheadPct =
      wifiStats.avgPostMs > 0
        ? Math.round(((ngrokStats.avgPostMs - wifiStats.avgPostMs) / wifiStats.avgPostMs) * 100)
        : null;
    endToEndDiffMs = ngrokStats.avgClientTotalMs - wifiStats.avgClientTotalMs;
  }

  // Determine largest measured bottleneck across all entries
  let largestBottleneck = "None measured";
  if (sessionBenchmarkEntries.length > 0) {
    const avgOpt = sessionBenchmarkEntries.reduce((a, e) => a + e.optimizationMs, 0) / sessionBenchmarkEntries.length;
    const avgTransport = sessionBenchmarkEntries.reduce((a, e) => a + e.estTransportMs, 0) / sessionBenchmarkEntries.length;
    const avgServer = sessionBenchmarkEntries.reduce((a, e) => a + e.serverProcessingMs, 0) / sessionBenchmarkEntries.length;
    const avgDb = sessionBenchmarkEntries.reduce((a, e) => a + e.dbQueryExecMs, 0) / sessionBenchmarkEntries.length;

    const maxVal = Math.max(avgOpt, avgTransport, avgServer, avgDb);
    if (maxVal === avgTransport) {
      largestBottleneck = `Network Transport / Tunnel Transit (${Math.round(avgTransport)} ms avg)`;
    } else if (maxVal === avgServer) {
      largestBottleneck = `Server Body Processing & Parse (${Math.round(avgServer)} ms avg)`;
    } else if (maxVal === avgDb) {
      largestBottleneck = `PostgreSQL / PostGIS Query Execution (${Math.round(avgDb)} ms avg)`;
    } else {
      largestBottleneck = `Client Canvas Optimization (${Math.round(avgOpt)} ms avg)`;
    }
  }

  return {
    wifiStats,
    ngrokStats,
    ngrokVsWifiOverheadMs,
    ngrokVsWifiOverheadPct,
    endToEndDiffMs,
    largestBottleneck,
  };
}

/**
 * Prints formatted CIVICLENS BENCHMARK SUMMARY to terminal / console log.
 */
export function printBenchmarkSessionSummary(): SessionSummaryResult {
  const summary = generateBenchmarkSessionSummary();
  const line = "============================================================";

  console.log(line);
  console.log("CIVICLENS BENCHMARK SUMMARY");
  console.log(line);

  if (summary.wifiStats) {
    console.log("MODE: WIFI_HTTP");
    console.log(` - Reports Captured:            ${summary.wifiStats.count}`);
    console.log(` - Avg Client Total Latency:    ${summary.wifiStats.avgClientTotalMs} ms (min: ${summary.wifiStats.minClientTotalMs} ms, max: ${summary.wifiStats.maxClientTotalMs} ms)`);
    console.log(` - Avg POST Round-Trip:         ${summary.wifiStats.avgPostMs} ms`);
    console.log(` - Avg Server Processing:       ${summary.wifiStats.avgServerMs} ms`);
    console.log(` - Avg PostGIS DB Insert:       ${summary.wifiStats.avgDbMs} ms`);
    console.log(` - Avg Optimized Payload:       ${summary.wifiStats.avgOptimizedPayloadKb} KB`);
    console.log(` - Avg Canvas Optimization:     ${summary.wifiStats.avgOptimizationMs} ms`);
  } else {
    console.log("MODE: WIFI_HTTP — No reports captured in this session.");
  }

  console.log(line);

  if (summary.ngrokStats) {
    console.log("MODE: NGROK_HTTPS");
    console.log(` - Reports Captured:            ${summary.ngrokStats.count}`);
    console.log(` - Avg Client Total Latency:    ${summary.ngrokStats.avgClientTotalMs} ms (min: ${summary.ngrokStats.minClientTotalMs} ms, max: ${summary.ngrokStats.maxClientTotalMs} ms)`);
    console.log(` - Avg POST Round-Trip:         ${summary.ngrokStats.avgPostMs} ms`);
    console.log(` - Avg Server Processing:       ${summary.ngrokStats.avgServerMs} ms`);
    console.log(` - Avg PostGIS DB Insert:       ${summary.ngrokStats.avgDbMs} ms`);
    console.log(` - Avg Optimized Payload:       ${summary.ngrokStats.avgOptimizedPayloadKb} KB`);
    console.log(` - Avg Canvas Optimization:     ${summary.ngrokStats.avgOptimizationMs} ms`);
  } else {
    console.log("MODE: NGROK_HTTPS — No reports captured in this session.");
  }

  console.log(line);

  if (summary.wifiStats && summary.ngrokStats) {
    console.log("COMPARATIVE OVERHEAD ANALYSIS (NGROK_HTTPS vs WIFI_HTTP):");
    console.log(` - End-to-End Latency Diff:      ${summary.endToEndDiffMs} ms`);
    console.log(` - POST Round-Trip Overhead:     ${summary.ngrokVsWifiOverheadMs} ms (${summary.ngrokVsWifiOverheadPct}% difference)`);
  }

  console.log(`PRIMARY LATENCY BOTTLENECK:    ${summary.largestBottleneck}`);
  console.log(line);

  return summary;
}
