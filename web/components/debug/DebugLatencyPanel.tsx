"use client";

import React, { useState } from "react";
import { LatencyDiagnostic } from "@/types/report";
import { isDebugModeEnabled } from "@/lib/debug-config";

interface DebugLatencyPanelProps {
  diagnostic?: LatencyDiagnostic;
}

export function DebugLatencyPanel({ diagnostic }: DebugLatencyPanelProps) {
  const [isOpen, setIsOpen] = useState<boolean>(true);

  if (!isDebugModeEnabled() || !diagnostic) {
    return null;
  }

  const formatSec = (val: number | null | undefined): string => {
    if (val == null || isNaN(val)) return "N/A";
    return `${val.toFixed(2)}s`;
  };

  const formatMs = (val: number | null | undefined): string => {
    if (val == null || isNaN(val)) return "N/A";
    return `${Math.round(val)}ms`;
  };

  const serverTiming = diagnostic.serverTiming;

  return (
    <div className="w-full rounded-xl border border-amber-500/40 bg-amber-500/5 dark:bg-amber-950/20 p-3 text-xs font-mono my-3 shadow-sm text-left">
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between cursor-pointer font-bold text-amber-700 dark:text-amber-400 select-none"
      >
        <div className="flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[18px]">bug_report</span>
          <span>⚡ TEMPORARY LATENCY DIAGNOSTIC</span>
        </div>
        <span className="text-[11px] underline">
          {isOpen ? "Hide" : "Show Diagnostics"}
        </span>
      </div>

      {isOpen && (
        <div className="mt-3 pt-2.5 border-t border-amber-500/30 flex flex-col gap-2.5">
          {/* Metrics Summary Grid */}
          <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-surface-container-lowest/80 border border-amber-500/20">
            <div className="flex flex-col">
              <span className="text-[10px] text-on-surface-variant uppercase font-semibold">GPS → Capture</span>
              <span className="font-bold text-on-surface">{formatSec(diagnostic.gpsToCaptureSec)}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] text-on-surface-variant uppercase font-semibold">Request → Server</span>
              <span className="font-bold text-amber-600 dark:text-amber-400">{formatSec(diagnostic.clientToServerSec)}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] text-on-surface-variant uppercase font-semibold">DB Insert</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatMs(diagnostic.dbInsertMs)}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] text-on-surface-variant uppercase font-semibold">Server Processing</span>
              <span className="font-bold text-on-surface">{formatMs(diagnostic.serverProcessingMs)}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] text-on-surface-variant uppercase font-semibold">Server → Client</span>
              <span className="font-bold text-amber-600 dark:text-amber-400">{formatSec(diagnostic.serverToClientSec)}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] text-on-surface-variant uppercase font-semibold">UI Update</span>
              <span className="font-bold text-on-surface">{formatMs(diagnostic.uiUpdateMs)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 font-bold">
            <span className="text-on-surface">TOTAL Submission Latency:</span>
            <span className="text-sm text-amber-700 dark:text-amber-300">{formatSec(diagnostic.totalRoundTripSec)}</span>
          </div>

          {/* Granular Backend Server Stages */}
          {serverTiming && (
            <div className="flex flex-col gap-1.5 p-2.5 rounded-lg bg-surface-container-low/90 border border-amber-500/30">
              <span className="font-semibold text-amber-700 dark:text-amber-400 uppercase text-[10px] mb-1">
                🔍 Granular Backend Server Stages:
              </span>
              <div className="flex justify-between text-[11px]">
                <span>1. Request Stream Read:</span>
                <span className="font-bold">{formatMs(serverTiming.requestBodyReadMs)}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>2. JSON Payload Parsing:</span>
                <span className="font-bold">{formatMs(serverTiming.jsonParseMs)}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>3. Image Data Extraction:</span>
                <span className="font-bold">{formatMs(serverTiming.imageExtractionMs)}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>4. Image Format Validation:</span>
                <span className="font-bold">{formatMs(serverTiming.imageValidationMs)}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>5. Evidence Metadata Validation:</span>
                <span className="font-bold">{formatMs(serverTiming.metadataValidationMs)}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>6. GPS Coordinate Validation:</span>
                <span className="font-bold">{formatMs(serverTiming.gpsValidationMs)}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>7. Geospatial Parameter Prep:</span>
                <span className="font-bold">{formatMs(serverTiming.geospatialPrepMs)}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>8. DB Schema Init Check:</span>
                <span className="font-bold">{formatMs(serverTiming.dbInitCheckMs)}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>9. DB Connection Acquire:</span>
                <span className="font-bold">{formatMs(serverTiming.dbConnectionAcquireMs)}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>10. PostgreSQL Query Exec:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatMs(serverTiming.dbQueryExecMs)}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>11. Response Construction:</span>
                <span className="font-bold">{formatMs(serverTiming.responseConstructionMs)}</span>
              </div>
              <div className="pt-1.5 mt-1 border-t border-surface-container-high flex justify-between font-bold text-[11px]">
                <span>SUM OF MEASURED STAGES:</span>
                <span>{formatMs(serverTiming.sumOfMeasuredStagesMs)}</span>
              </div>
              <div className="flex justify-between font-bold text-[11px] text-amber-600 dark:text-amber-400">
                <span>TOTAL SERVER PROCESSING:</span>
                <span>{formatMs(serverTiming.totalServerProcessingMs)}</span>
              </div>
              <div className={`flex justify-between font-bold text-[11px] ${serverTiming.unaccountedServerTimeMs > 100 ? "text-error" : "text-emerald-600 dark:text-emerald-400"}`}>
                <span>UNACCOUNTED SERVER TIME:</span>
                <span>{formatMs(serverTiming.unaccountedServerTimeMs)}</span>
              </div>
            </div>
          )}

          {/* Breakdown Info */}
          <div className="flex flex-col gap-1 text-[11px] text-on-surface-variant bg-surface-container-low/60 p-2 rounded-lg">
            <div><strong>Payload Size:</strong> {diagnostic.payloadSizeKb} KB</div>
            <div><strong>IndexedDB Write:</strong> {formatMs(diagnostic.idbWriteMs)}</div>
            <div><strong>Total Capture-to-UI:</strong> {formatSec(diagnostic.totalCaptureToUiSec)}</div>
          </div>

          {/* Client Image Optimization Diagnostics */}
          {diagnostic.imageOptimization && (
            <div className="flex flex-col gap-1.5 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-on-surface">
              <span className="font-semibold text-emerald-700 dark:text-emerald-400 uppercase text-[10px] mb-0.5">
                📸 Client Image Optimization (Stage 4):
              </span>
              <div className="flex justify-between text-[11px]">
                <span>Active Profile:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{diagnostic.imageOptimization.profileName}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>Original File:</span>
                <span className="font-semibold">{diagnostic.imageOptimization.originalSizeKb} KB ({diagnostic.imageOptimization.originalWidth}x{diagnostic.imageOptimization.originalHeight})</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>Optimized JPEG:</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{diagnostic.imageOptimization.optimizedSizeKb} KB ({diagnostic.imageOptimization.optimizedWidth}x{diagnostic.imageOptimization.optimizedHeight})</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>Compression Ratio:</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-300">~{diagnostic.imageOptimization.compressionRatio}x reduction</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>Client Canvas Duration:</span>
                <span className="font-bold">{diagnostic.imageOptimization.processingMs} ms</span>
              </div>
            </div>
          )}

          {/* Complete 9-Timestamp Waterfall */}
          <div className="flex flex-col gap-1 pt-2 border-t border-amber-500/20 text-[10px] leading-tight text-on-surface-variant">
            <span className="font-semibold text-amber-700 dark:text-amber-400 uppercase text-[9px] mb-1">
              Exact Timestamp Waterfall (ISO-8601):
            </span>
            <div>1. positionTimestamp: <span className="text-on-surface">{diagnostic.positionTimestamp || "N/A"}</span></div>
            <div>2. capturedTimestamp: <span className="text-on-surface">{diagnostic.capturedTimestamp}</span></div>
            <div>3. submitStartedTimestamp: <span className="text-on-surface">{diagnostic.submitStartedTimestamp}</span></div>
            <div>4. serverReceivedTimestamp: <span className="text-on-surface">{diagnostic.serverReceivedTimestamp}</span></div>
            <div>5. dbInsertStartedTimestamp: <span className="text-on-surface">{diagnostic.dbInsertStartedTimestamp}</span></div>
            <div>6. dbInsertCompletedTimestamp: <span className="text-on-surface">{diagnostic.dbInsertCompletedTimestamp}</span></div>
            <div>7. responseStartedTimestamp: <span className="text-on-surface">{diagnostic.responseStartedTimestamp}</span></div>
            <div>8. clientResponseReceivedTimestamp: <span className="text-on-surface">{diagnostic.clientResponseReceivedTimestamp}</span></div>
            <div>9. uiUpdatedTimestamp: <span className="text-on-surface">{diagnostic.uiUpdatedTimestamp}</span></div>
          </div>
        </div>
      )}
    </div>
  );
}
