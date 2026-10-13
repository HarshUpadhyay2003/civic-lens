// STAGE 4 BENCHMARK — TEMPORARY BENCHMARK CONTROL WIDGET
"use client";

import React, { useState, useEffect } from "react";
import {
  IMAGE_COMPRESSION_PROFILES,
  CompressionProfileKey,
  getActiveCompressionProfile,
  setActiveCompressionProfile,
} from "@/lib/image-optimizer";
import {
  NetworkMode,
  getActiveNetworkMode,
  setActiveNetworkMode,
  printBenchmarkSessionSummary,
  getBenchmarkEntries,
  clearBenchmarkSession,
  SessionSummaryResult,
} from "@/lib/benchmark-session";

import { isDebugModeEnabled } from "@/lib/debug-config";

export function BenchmarkProfileSelector() {
  const [profile, setProfile] = useState<CompressionProfileKey>("BALANCED_1280");
  const [netMode, setNetMode] = useState<NetworkMode>("WIFI_HTTP");
  const [showSummary, setShowSummary] = useState<boolean>(false);
  const [summaryData, setSummaryData] = useState<SessionSummaryResult | null>(null);
  const [isDebug, setIsDebug] = useState<boolean>(false);

  useEffect(() => {
    setIsDebug(isDebugModeEnabled());
    const activeProf = getActiveCompressionProfile();
    setProfile(activeProf.name);
    setNetMode(getActiveNetworkMode());
  }, []);

  if (!isDebug) {
    return null;
  }

  const handleProfileChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const key = e.target.value as CompressionProfileKey;
    setProfile(key);
    setActiveCompressionProfile(key);
  };

  const handleModeChange = (mode: NetworkMode) => {
    setNetMode(mode);
    setActiveNetworkMode(mode);
  };

  const handlePrintSummary = () => {
    const result = printBenchmarkSessionSummary();
    setSummaryData(result);
    setShowSummary(true);
  };

  const entriesCount = typeof window !== "undefined" ? getBenchmarkEntries().length : 0;

  return (
    <div className="w-full p-3 rounded-2xl bg-surface-container-high/90 border border-primary/30 flex flex-col gap-2 text-xs font-mono my-2 select-none shadow-sm text-left">
      <div className="flex items-center justify-between border-b border-outline-variant/40 pb-2">
        <div className="flex items-center gap-1.5 text-primary font-bold">
          <span className="material-symbols-outlined text-[18px]">speed</span>
          <span>⚡ STAGE 4 BENCHMARK CONTROLS</span>
        </div>
        <span className="text-[10px] text-on-surface-variant bg-surface-container-lowest px-2 py-0.5 rounded-full font-semibold">
          Captured: {entriesCount}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
        {/* Profile Switcher */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] text-on-surface-variant font-semibold uppercase">
            Image Profile:
          </label>
          <select
            value={profile}
            onChange={handleProfileChange}
            className="px-2 py-1.5 rounded-lg bg-surface-container-lowest text-on-surface text-[11px] font-mono border border-outline-variant font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
          >
            {Object.values(IMAGE_COMPRESSION_PROFILES).map((p) => (
              <option key={p.name} value={p.name}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        {/* Network Mode Selector */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] text-on-surface-variant font-semibold uppercase">
            Network Mode:
          </label>
          <div className="flex rounded-lg overflow-hidden border border-outline-variant bg-surface-container-lowest p-0.5">
            <button
              type="button"
              onClick={() => handleModeChange("WIFI_HTTP")}
              className={`flex-1 py-1 text-[10px] font-bold rounded-md transition-colors ${
                netMode === "WIFI_HTTP"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              WIFI_HTTP
            </button>
            <button
              type="button"
              onClick={() => handleModeChange("NGROK_HTTPS")}
              className={`flex-1 py-1 text-[10px] font-bold rounded-md transition-colors ${
                netMode === "NGROK_HTTPS"
                  ? "bg-secondary text-on-secondary"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              NGROK_HTTPS
            </button>
          </div>
        </div>
      </div>

      {/* Session Actions */}
      <div className="flex items-center justify-between pt-1 gap-2 border-t border-outline-variant/30 mt-1">
        <button
          type="button"
          onClick={handlePrintSummary}
          className="px-3 py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 font-bold text-[11px] transition-colors flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-[14px]">terminal</span>
          <span>Print Session Summary</span>
        </button>

        {entriesCount > 0 && (
          <button
            type="button"
            onClick={() => {
              clearBenchmarkSession();
              setShowSummary(false);
            }}
            className="text-[10px] text-outline hover:text-error transition-colors"
          >
            Clear Session ({entriesCount})
          </button>
        )}
      </div>

      {/* Modal / Expandable Summary Panel */}
      {showSummary && summaryData && (
        <div className="mt-2 p-3 rounded-xl bg-surface-container-lowest border border-primary/40 text-[11px] flex flex-col gap-2">
          <div className="flex items-center justify-between font-bold text-primary border-b pb-1">
            <span>📊 CIVICLENS BENCHMARK SUMMARY</span>
            <button
              onClick={() => setShowSummary(false)}
              className="text-on-surface-variant hover:text-on-surface"
            >
              ✕
            </button>
          </div>

          {summaryData.wifiStats ? (
            <div className="flex flex-col gap-0.5 text-on-surface">
              <span className="font-bold text-primary">WIFI_HTTP ({summaryData.wifiStats.count} reports):</span>
              <div>• Avg Client Total: <strong>{summaryData.wifiStats.avgClientTotalMs} ms</strong></div>
              <div>• Avg POST Round-Trip: <strong>{summaryData.wifiStats.avgPostMs} ms</strong></div>
              <div>• Avg Server Processing: <strong>{summaryData.wifiStats.avgServerMs} ms</strong></div>
              <div>• Avg PostGIS Query: <strong>{summaryData.wifiStats.avgDbMs} ms</strong></div>
            </div>
          ) : (
            <div className="text-on-surface-variant italic">WIFI_HTTP: No reports logged yet.</div>
          )}

          {summaryData.ngrokStats ? (
            <div className="flex flex-col gap-0.5 text-on-surface pt-1 border-t border-outline-variant/20">
              <span className="font-bold text-secondary">NGROK_HTTPS ({summaryData.ngrokStats.count} reports):</span>
              <div>• Avg Client Total: <strong>{summaryData.ngrokStats.avgClientTotalMs} ms</strong></div>
              <div>• Avg POST Round-Trip: <strong>{summaryData.ngrokStats.avgPostMs} ms</strong></div>
              <div>• Avg Server Processing: <strong>{summaryData.ngrokStats.avgServerMs} ms</strong></div>
              <div>• Avg PostGIS Query: <strong>{summaryData.ngrokStats.avgDbMs} ms</strong></div>
            </div>
          ) : (
            <div className="text-on-surface-variant italic">NGROK_HTTPS: No reports logged yet.</div>
          )}

          {summaryData.wifiStats && summaryData.ngrokStats && (
            <div className="pt-1.5 border-t border-outline-variant/30 text-amber-600 dark:text-amber-400 font-bold">
              ⚡ NGROK Overhead: +{summaryData.ngrokVsWifiOverheadMs} ms ({summaryData.ngrokVsWifiOverheadPct}% higher)
            </div>
          )}

          <div className="pt-1 text-[10px] text-on-surface-variant border-t border-outline-variant/20">
            <strong>Primary Bottleneck:</strong> {summaryData.largestBottleneck}
          </div>
        </div>
      )}
    </div>
  );
}
