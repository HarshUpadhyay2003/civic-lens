"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Header } from "@/components/navigation/Header";
import { BottomNav } from "@/components/navigation/BottomNav";
import { BenchmarkProfileSelector } from "@/components/debug/BenchmarkProfileSelector";
import { isDebugModeEnabled, setDebugModeEnabled } from "@/lib/debug-config";
import {
  exportGpsTestJson,
  getGpsTestObservationsCount,
  clearGpsTestObservations,
  getStoredResearchKey,
  setStoredResearchKey,
} from "@/lib/gps-test-store";

export default function DevConsolePage() {
  const [isDebug, setIsDebug] = useState<boolean>(false);
  const [obsCount, setObsCount] = useState<number>(0);
  const [researchKey, setResearchKeyState] = useState<string>("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    Promise.resolve().then(() => {
      setIsDebug(isDebugModeEnabled());
      setResearchKeyState(getStoredResearchKey() || "");
    });
    getGpsTestObservationsCount().then(setObsCount).catch(() => setObsCount(0));
  }, []);

  const handleSaveKey = () => {
    setStoredResearchKey(researchKey);
    setStatusMessage("Research telemetry key saved in browser storage.");
  };

  const handleToggleDebug = () => {
    const next = !isDebug;
    setDebugModeEnabled(next);
    setIsDebug(next);
    setStatusMessage(next ? "Developer Mode activated." : "Developer Mode deactivated.");
  };

  const handleExport = async () => {
    const result = await exportGpsTestJson();
    if (result.success) {
      setStatusMessage(`Exported ${result.count} test observations successfully.`);
    } else {
      setStatusMessage(`Export failed: ${result.error || "unknown error"}`);
    }
  };

  const handleClear = async () => {
    if (confirm("Clear all recorded GPS test observations? This cannot be undone.")) {
      const ok = await clearGpsTestObservations();
      if (ok) {
        setObsCount(0);
        setStatusMessage("Cleared GPS observations log.");
      }
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Header title="Research & Diagnostics" subtitle="Developer Console" showBack fallbackHref="/" />

      <main className="flex-1 flex flex-col relative w-full pt-16 pb-24 bg-surface max-w-md mx-auto px-4 gap-4">
        <div className="rounded-2xl p-4 bg-surface-container-low border border-surface-container mt-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-on-surface">Developer Mode</h2>
              <p className="text-xs text-on-surface-variant">Enable telemetry widgets and benchmark profiling</p>
            </div>
            <button
              onClick={handleToggleDebug}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                isDebug
                  ? "bg-primary text-on-primary shadow-sm"
                  : "bg-surface-container-high text-on-surface-variant"
              }`}
            >
              {isDebug ? "Enabled" : "Disabled"}
            </button>
          </div>
          {statusMessage && (
            <p className="text-xs font-mono text-primary mt-2">{statusMessage}</p>
          )}
        </div>

        {/* GPS Test Controls & Compression Profiles */}
        <div className="w-full">
          <BenchmarkProfileSelector />
        </div>

        {/* Telemetry Actions Card */}
        <div className="rounded-2xl p-4 bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface">Recorded Test Telemetry</span>
            <span className="font-mono text-xs text-primary font-semibold bg-primary/10 px-2 py-0.5 rounded-full">
              {obsCount} observations
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={handleExport}
              disabled={obsCount === 0}
              className="h-10 px-3 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]">download</span>
              <span>Export JSON</span>
            </button>

            <button
              onClick={handleClear}
              disabled={obsCount === 0}
              className="h-10 px-3 rounded-xl bg-surface-container-high text-error text-xs font-semibold hover:bg-surface-container-highest transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]">delete_sweep</span>
              <span>Clear Log</span>
            </button>
          </div>
        </div>

        {/* Hosted Environment Research Key Configuration */}
        <div className="rounded-2xl p-4 bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-2.5">
          <span className="text-xs font-bold text-on-surface">Hosted Telemetry Authorization</span>
          <p className="text-[11px] text-on-surface-variant leading-tight">
            Configure the client key for authenticating with <code className="font-mono">/api/dev/gps-telemetry</code> in protected environments.
          </p>
          <div className="flex items-center gap-2 pt-1">
            <input
              type="password"
              placeholder="Enter RESEARCH_TELEMETRY_KEY"
              value={researchKey}
              onChange={(e) => setResearchKeyState(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl bg-surface-container-low border border-surface-container text-xs font-mono text-on-surface"
            />
            <button
              onClick={handleSaveKey}
              className="px-3 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-all"
            >
              Save Key
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-2">
          <Link
            href="/report"
            className="w-full h-11 rounded-xl bg-surface-container text-on-surface text-xs font-semibold flex items-center justify-center gap-2 hover:bg-surface-container-high transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">photo_camera</span>
            <span>Test Citizen Capture Flow</span>
          </Link>
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
