// STAGE 4 BENCHMARK & GPS TEST MODE — DEVELOPER CONTROL WIDGET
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
import {
  isGpsTestModeEnabled,
  setGpsTestModeEnabled,
  getStoredTestSessionId,
  getGpsTestObservationsCount,
  clearGpsTestObservations,
  endGpsTestSession,
  PhysicalPointLabel,
  PHYSICAL_POINTS,
  PHYSICAL_TARGET_IDS,
  getSelectedPhysicalPoint,
  setSelectedPhysicalPoint,
  MovementCondition,
  getSelectedMovementCondition,
  setSelectedMovementCondition,
  getTestBatchId,
  resetTestBatchId,
  getApproxMovementSteps,
  setApproxMovementSteps,
  getNextCaptureSequence,
} from "@/lib/gps-test-store";

export function BenchmarkProfileSelector() {
  // Underlying compression & network benchmark state preserved
  const [profile, setProfile] = useState<CompressionProfileKey>("BALANCED_1280");
  const [netMode, setNetMode] = useState<NetworkMode>("WIFI_HTTP");
  const [showSummary, setShowSummary] = useState<boolean>(false);
  const [summaryData, setSummaryData] = useState<SessionSummaryResult | null>(null);
  const [isDebug, setIsDebug] = useState<boolean>(false);

  // GPS Testing Mode State
  const [isGpsTestMode, setIsGpsTestMode] = useState<boolean>(false);
  const [testSessionId, setTestSessionId] = useState<string>("");
  const [observationCount, setObservationCount] = useState<number>(0);
  const [selectedPoint, setSelectedPoint] = useState<PhysicalPointLabel | null>(null);
  const [selectedCondition, setSelectedCondition] = useState<MovementCondition | null>(null);
  const [approxSteps, setApproxStepsState] = useState<number>(4);
  const [currentBatchId, setCurrentBatchId] = useState<string>("");
  const [currentSequence, setCurrentSequence] = useState<number>(1);
  const [gpsFeedback, setGpsFeedback] = useState<{ message: string; isError: boolean } | null>(null);

  useEffect(() => {
    let isCancelled = false;

    // Asynchronously synchronize client-side debug and test configuration
    const init = async () => {
      const debug = isDebugModeEnabled();
      if (isCancelled) return;
      setIsDebug(debug);
      if (!debug) return;

      const activeProf = getActiveCompressionProfile();
      setProfile(activeProf.name);
      setNetMode(getActiveNetworkMode());

      setIsGpsTestMode(isGpsTestModeEnabled());
      setTestSessionId(getStoredTestSessionId());
      const pt = getSelectedPhysicalPoint();
      setSelectedPoint(pt);
      const cond = getSelectedMovementCondition();
      setSelectedCondition(cond);
      const steps = getApproxMovementSteps() || 4;
      setApproxStepsState(steps);
      if (cond) {
        const batch = getTestBatchId(cond) || "";
        setCurrentBatchId(batch);
        if (pt) {
          const seq = await getNextCaptureSequence(batch, pt, cond).catch(() => 1);
          if (!isCancelled) setCurrentSequence(seq);
        }
      }
      const count = await getGpsTestObservationsCount().catch(() => 0);
      if (!isCancelled) setObservationCount(count);
    };

    void init();
    return () => {
      isCancelled = true;
    };
  }, []);

  if (!isDebug) {
    return null;
  }

  // Preserved underlying functions for compression & network modes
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

  const handleToggleGpsTestMode = async () => {
    const next = !isGpsTestMode;
    setGpsTestModeEnabled(next);
    setIsGpsTestMode(next);
    setTestSessionId(getStoredTestSessionId());
    if (!next) {
      endGpsTestSession().catch(() => {});
    }
    const count = await getGpsTestObservationsCount().catch(() => 0);
    setObservationCount(count);
    setGpsFeedback({
      message: next ? "GPS Testing Mode is now ON." : "GPS Testing Mode is now OFF.",
      isError: false,
    });
  };

  const handleSelectPoint = (pt: PhysicalPointLabel) => {
    const next = selectedPoint === pt ? null : pt;
    setSelectedPoint(next);
    setSelectedPhysicalPoint(next);
    if (next && selectedCondition) {
      const batch = getTestBatchId(selectedCondition);
      getNextCaptureSequence(batch, next, selectedCondition).then(setCurrentSequence).catch(() => setCurrentSequence(1));
    }
  };

  const handleSelectCondition = (cond: MovementCondition) => {
    setSelectedCondition(cond);
    setSelectedMovementCondition(cond);
    const batch = getTestBatchId(cond) || "";
    setCurrentBatchId(batch);
    if (selectedPoint) {
      getNextCaptureSequence(batch, selectedPoint, cond).then(setCurrentSequence).catch(() => setCurrentSequence(1));
    }
  };

  const handleSelectSteps = (steps: number) => {
    setApproxStepsState(steps);
    setApproxMovementSteps(steps);
  };

  const handleResetBatch = () => {
    if (!selectedCondition) return;
    const nextBatch = resetTestBatchId(selectedCondition);
    setCurrentBatchId(nextBatch);
    if (selectedPoint) {
      getNextCaptureSequence(nextBatch, selectedPoint, selectedCondition).then(setCurrentSequence).catch(() => setCurrentSequence(1));
    }
    setGpsFeedback({ message: `Started new batch: ${nextBatch}`, isError: false });
  };

  const handleClearGpsLog = async () => {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Clear all recorded GPS test observations? This cannot be undone.")
    ) {
      return;
    }
    const cleared = await clearGpsTestObservations();
    if (cleared) {
      setObservationCount(0);
      setSelectedPoint(null);
      setSelectedCondition(null);
      setSelectedMovementCondition(null);
      setTestSessionId(getStoredTestSessionId());
      setCurrentSequence(1);
      setGpsFeedback({ message: "Cleared GPS test observation log.", isError: false });
    } else {
      setGpsFeedback({ message: "Failed to clear GPS log.", isError: true });
    }
  };

  return (
    <div className="w-full p-2.5 rounded-2xl bg-surface-container-high/90 border border-primary/30 flex flex-col gap-2 text-xs font-mono my-2 select-none shadow-sm text-left">
      {/* Simplified Developer Interface: GPS Test Mode Toggle */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-primary font-bold">
          <span className="material-symbols-outlined text-[18px]">pin_drop</span>
          <span className="text-[11px] tracking-wide">GPS TEST MODE</span>
        </div>

        <button
          type="button"
          onClick={handleToggleGpsTestMode}
          className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all cursor-pointer ${
            isGpsTestMode
              ? "bg-amber-500 text-on-primary border-amber-600 shadow-xs"
              : "bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:text-on-surface"
          }`}
        >
          {isGpsTestMode ? "● ON (TEST MODE)" : "○ OFF"}
        </button>
      </div>

      {/* Active Session & Auto-write details (visible when ON) */}
      {isGpsTestMode && (
        <div className="flex flex-col gap-2 pt-1 border-t border-outline-variant/30">
          <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[10px] text-amber-800 dark:text-amber-300 flex items-center justify-between gap-1">
            <span className="truncate">
              Session: <span className="font-bold">{testSessionId}</span>
            </span>
            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 font-bold shrink-0">
              {observationCount} Obs
            </span>
          </div>

          <div className="text-[9.5px] text-on-surface-variant/80 flex items-center gap-1">
            <span className="material-symbols-outlined text-[13px] text-primary">save</span>
            <span>
              Auto-logging to <code className="font-bold text-on-surface">.local-test-data/gps-test-session.json</code>
            </span>
          </div>

          {/* 1. Choose Point — Preserved options and offsets */}
          <div className="flex flex-col gap-1 pt-0.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-on-surface-variant font-semibold uppercase">
                1. Choose Point:
              </span>
              {selectedPoint && (
                <button
                  type="button"
                  onClick={() => handleSelectPoint(selectedPoint)}
                  className="text-[9px] text-outline hover:text-error cursor-pointer"
                >
                  Clear point
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
              {(Object.keys(PHYSICAL_POINTS) as PhysicalPointLabel[]).map((label) => {
                const def = PHYSICAL_POINTS[label];
                const isSelected = selectedPoint === label;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => handleSelectPoint(label)}
                    className={`py-1 px-1 rounded-md text-[10px] font-bold border transition-all text-center cursor-pointer ${
                      isSelected
                        ? "bg-amber-600 text-white border-amber-700 shadow-xs"
                        : "bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:border-primary/40"
                    }`}
                    title={def.displayName}
                  >
                    {def.displayName}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Movement Condition — Stationary or Walking */}
          <div className="flex flex-col gap-1.5 pt-1 border-t border-outline-variant/30">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-on-surface-variant font-semibold uppercase">
                2. Movement Condition <span className="text-error font-bold">*</span>:
              </span>
              {selectedCondition && (
                <span className="text-[9.5px] font-mono text-primary font-bold">
                  {selectedCondition}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {/* Stationary Option */}
              <button
                type="button"
                id="condition-stationary-btn"
                onClick={() => handleSelectCondition("STATIONARY")}
                className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1 ${
                  selectedCondition === "STATIONARY"
                    ? "bg-amber-500/15 border-amber-500 text-on-surface shadow-xs ring-1 ring-amber-500"
                    : "bg-surface-container-lowest border-outline-variant text-on-surface-variant hover:border-primary/40"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[11px] flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[15px] text-primary">accessibility_new</span>
                    Stationary
                  </span>
                  {selectedCondition === "STATIONARY" && (
                    <span className="text-amber-600 dark:text-amber-400 font-bold text-[11px]">✓</span>
                  )}
                </div>
                <p className="text-[9.5px] text-on-surface-variant/90 leading-tight">
                  I remain at the same marked physical position while collecting readings.
                </p>
              </button>

              {/* Walking Option */}
              <button
                type="button"
                id="condition-walking-btn"
                onClick={() => handleSelectCondition("WALKING")}
                className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1 ${
                  selectedCondition === "WALKING"
                    ? "bg-amber-500/15 border-amber-500 text-on-surface shadow-xs ring-1 ring-amber-500"
                    : "bg-surface-container-lowest border-outline-variant text-on-surface-variant hover:border-primary/40"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[11px] flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[15px] text-primary">directions_walk</span>
                    Walking
                  </span>
                  {selectedCondition === "WALKING" && (
                    <span className="text-amber-600 dark:text-amber-400 font-bold text-[11px]">✓</span>
                  )}
                </div>
                <p className="text-[9.5px] text-on-surface-variant/90 leading-tight">
                  I move approximately 3–5 normal steps between readings.
                </p>
              </button>
            </div>

            {/* 3. Dynamic Short Instruction Based on Selected Condition */}
            {selectedCondition === "STATIONARY" && (
              <div className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/30 text-[10px] text-blue-900 dark:text-blue-200 flex items-start gap-1.5 leading-snug">
                <span className="material-symbols-outlined text-[15px] text-blue-600 shrink-0 mt-0.5">info</span>
                <span>
                  <strong>Instruction:</strong> Remain at the marked position and keep your phone position as consistent as practical.
                </span>
              </div>
            )}

            {selectedCondition === "WALKING" && (
              <div className="flex flex-col gap-1.5">
                <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[10px] text-amber-900 dark:text-amber-200 flex items-start gap-1.5 leading-snug">
                  <span className="material-symbols-outlined text-[15px] text-amber-600 shrink-0 mt-0.5">info</span>
                  <span>
                    <strong>Instruction:</strong> Move approximately 3–5 normal steps between captures, following a consistent path. Keep the same physical target associated with this test point.
                  </span>
                </div>

                {/* Approximate step count option for walking */}
                <div className="flex items-center justify-between px-1 text-[9.5px] text-on-surface-variant">
                  <span>Steps taken since last capture:</span>
                  <div className="flex items-center gap-1">
                    {[3, 4, 5].map((steps) => (
                      <button
                        key={steps}
                        type="button"
                        onClick={() => handleSelectSteps(steps)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-all cursor-pointer ${
                          approxSteps === steps
                            ? "bg-amber-600 text-white border-amber-700"
                            : "bg-surface-container-lowest text-on-surface-variant border-outline-variant"
                        }`}
                      >
                        {steps} steps
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Experiment Metadata Preview Badge */}
            {selectedCondition && (
              <div className="p-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-[9.5px] text-on-surface-variant flex items-center justify-between gap-1">
                <div className="truncate">
                  {selectedPoint ? (
                    <>
                      Target: <strong className="text-on-surface">{PHYSICAL_TARGET_IDS[selectedPoint]}</strong> |{" "}
                    </>
                  ) : null}
                  Batch: <strong className="text-on-surface font-mono">{currentBatchId}</strong>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedPoint && (
                    <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-bold">
                      Seq #{currentSequence}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleResetBatch}
                    className="text-[9px] text-primary hover:underline cursor-pointer"
                    title="Start a new batch run"
                  >
                    New Batch
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Reset / Clear Log Option */}
          {observationCount > 0 && (
            <div className="flex justify-end pt-0.5">
              <button
                type="button"
                onClick={handleClearGpsLog}
                className="text-[10px] text-outline hover:text-error transition-colors cursor-pointer"
              >
                Clear Log ({observationCount})
              </button>
            </div>
          )}
        </div>
      )}

      {/* GPS Test Feedback / Error banner */}
      {gpsFeedback && (
        <div
          className={`p-1.5 rounded-lg text-[10px] flex items-center justify-between gap-1 ${
            gpsFeedback.isError
              ? "bg-error-container text-on-error-container border border-error/30"
              : "bg-secondary-container text-on-secondary-container border border-secondary/30"
          }`}
        >
          <span className="truncate">{gpsFeedback.message}</span>
          <button
            type="button"
            onClick={() => setGpsFeedback(null)}
            className="text-xs font-bold px-1 hover:opacity-80"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
