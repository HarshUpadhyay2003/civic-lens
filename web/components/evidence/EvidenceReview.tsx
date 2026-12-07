"use client";

import React, { useState } from "react";
import { Header } from "../navigation/Header";
import { CATEGORY_OPTIONS } from "@/lib/constants";
import { EvidenceMetadata, ReportCategory } from "@/types/report";
import { formatTimestamp, formatLocationStatus } from "@/lib/format-utils";
import { formatCoordinates, openExternalMap, validateLocationReadiness } from "@/lib/map-utils";

interface EvidenceReviewProps {
  image: string;
  metadata: EvidenceMetadata;
  onSubmit: (category: ReportCategory, categoryLabel: string) => void;
  onBack: () => void;
  onRetryLocation?: () => void;
  onRefreshLocation?: () => void;
  liveFix?: {
    latitude: number | null;
    longitude: number | null;
    accuracy: number | null;
    status: string;
    positionTimestamp?: string | null;
  } | null;
  isSubmitting?: boolean;
}

export function EvidenceReview({
  image,
  metadata,
  onSubmit,
  onBack,
  onRetryLocation,
  onRefreshLocation,
  isSubmitting = false,
}: EvidenceReviewProps) {
  // Explicit category selection required: starts null
  const [selectedCat, setSelectedCat] = useState<ReportCategory | null>(null);

  const selectedOption = selectedCat
    ? CATEGORY_OPTIONS.find((c) => c.id === selectedCat) || null
    : null;

  const readiness = validateLocationReadiness(metadata);
  // Submission strictly disabled until a valid category is explicitly chosen AND location is ready
  const canSubmit = readiness.isReady && selectedCat !== null && !isSubmitting;

  const isSnapshotStored =
    metadata.latitude != null &&
    metadata.longitude != null &&
    metadata.locationSnapshot != null;

  const { pillText, warningText } = formatLocationStatus(
    metadata.locationStatus,
    metadata.gpsAccuracyMeters,
    {
      isSnapshot: isSnapshotStored,
      isRefreshed: metadata.isExplicitlyRefreshed,
    }
  );

  const handleSubmit = () => {
    if (!canSubmit || !selectedCat || !selectedOption) return;
    onSubmit(selectedCat, selectedOption.title);
  };

  const hasLocation = metadata.latitude != null && metadata.longitude != null;

  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Header
        title="Review Report"
        subtitle="CivicLens Evidence Review"
        showBack
        onBack={onBack}
      />

      <main className="flex-1 flex flex-col relative w-full pt-16 pb-12 bg-surface max-w-md mx-auto">
        <div className="px-4 pt-3 pb-8 flex flex-col gap-4 w-full">
          {/* Step Counter */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-secondary-container text-on-secondary-container text-[12px]">
                <span className="material-symbols-outlined text-[14px]">
                  visibility
                </span>
              </span>
              <span className="font-mono text-[11px] uppercase text-on-surface-variant tracking-wider">
                Step 2 of 3 · Category Selection
              </span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-highest text-primary font-mono text-[10px] font-semibold">
              Evidence Captured
            </span>
          </div>

          {/* Real Captured Evidence Image Card */}
          <div className="relative w-full rounded-2xl overflow-hidden shadow-md bg-surface-container-lowest border border-surface-container-high">
            <div className="relative aspect-[4/3] w-full overflow-hidden">
              {image && (image.startsWith("data:") || image.startsWith("http")) ? (
                <img
                  src={image}
                  alt="Actual captured field evidence"
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full bg-surface-variant flex items-center justify-center text-on-surface-variant">
                  <span className="material-symbols-outlined text-[40px]">image</span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-on-surface/80 via-transparent to-transparent pointer-events-none"></div>

              {/* CAPTURED EVIDENCE Badge */}
              <div className="absolute top-3 left-3 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/80 backdrop-blur-md text-white border border-white/20 shadow-lg">
                <span className="material-symbols-outlined text-[15px] text-emerald-400">
                  photo_camera
                </span>
                <span className="font-mono text-[10px] tracking-wide font-bold">
                  CAPTURED EVIDENCE
                </span>
              </div>

              {/* Real Location Overlay Badge */}
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 p-3 rounded-xl bg-black/85 backdrop-blur-md text-white border border-white/20 shadow-lg">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="material-symbols-outlined text-[16px] text-emerald-400 shrink-0">
                    {metadata.locationStatus === "SUCCESS" || metadata.locationStatus === "LOW_ACCURACY"
                      ? "location_on"
                      : "location_off"}
                  </span>
                  <span className="font-mono text-[11px] truncate tracking-wide font-semibold text-white">
                    {pillText}
                  </span>
                </div>
                {metadata.gpsAccuracyMeters != null && (
                  <span className="font-mono text-[10px] bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 px-2.5 py-0.5 rounded-full shrink-0 font-bold">
                    ±{Math.round(metadata.gpsAccuracyMeters)}m
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Location Retry / Mandatory Location Banner */}
          {(!readiness.isReady && !readiness.isAcquiring) && (
            <div className="rounded-2xl p-4 bg-error-container text-on-error-container flex flex-col gap-3 border border-error/30">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-semibold">
                    {metadata.locationStatus === "PERMISSION_DENIED"
                      ? "Location access denied"
                      : metadata.locationStatus === "TIMEOUT"
                      ? "Location request timed out"
                      : metadata.locationStatus === "UNAVAILABLE"
                      ? "Location unavailable"
                      : "GPS position required"}
                  </span>
                  <span className="text-[11px] opacity-90 leading-tight">
                    {metadata.locationStatus === "PERMISSION_DENIED"
                      ? "Location permission is required to submit a report. Please enable location access in your device or browser settings and retry."
                      : metadata.locationStatus === "TIMEOUT"
                      ? "Could not acquire satellite fix within timeout. Move outdoors with clear sky view and retry."
                      : metadata.locationStatus === "UNAVAILABLE"
                      ? "Device location is disabled or unavailable. Please enable device GPS location and retry."
                      : "A valid GPS location fix is required before submitting evidence. Please retry acquisition."}
                  </span>
                </div>
                {onRetryLocation && (
                  <button
                    type="button"
                    onClick={onRetryLocation}
                    className="px-3 py-1.5 rounded-xl bg-error text-on-error text-xs font-semibold shrink-0 shadow-sm"
                  >
                    Try again
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Low Accuracy Warning Banner */}
          {warningText && (
            <div className="rounded-2xl p-3 px-4 bg-surface-container-high text-on-surface flex items-center justify-between gap-2 border border-outline-variant/40">
              <div className="flex items-center gap-2 min-w-0">
                <span className="material-symbols-outlined text-warning text-[18px] shrink-0">
                  warning
                </span>
                <span className="text-xs truncate">{warningText}</span>
              </div>
              {onRetryLocation && (
                <button
                  onClick={onRetryLocation}
                  className="px-2.5 py-1 rounded-lg bg-surface-container text-on-surface text-[11px] font-semibold shrink-0 border border-outline-variant/40"
                >
                  Refresh GPS
                </button>
              )}
            </div>
          )}

          {/* Real Metadata Evidence Insight Card */}
          <div className="rounded-2xl p-5 bg-surface-container-lowest shadow-md flex flex-col gap-4 border border-surface-container-high">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-primary">
                <span className="material-symbols-outlined text-[20px]">
                  verified
                </span>
                <span className="text-base text-primary font-bold tracking-tight">
                  Evidence metadata
                </span>
              </div>
              <span className="font-mono text-[10px] text-on-surface-variant bg-surface-container px-2 py-0.5 rounded-full">
                {metadata.isExplicitlyRefreshed
                  ? "Location Updated"
                  : isSnapshotStored
                  ? "Location Verified"
                  : "Device Location"}
              </span>
            </div>

            {/* Real Metadata Details Grid */}
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-surface-container-low border border-surface-container">
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-mono uppercase text-on-surface-variant font-medium">
                  Captured
                </span>
                <span className="text-xs text-on-surface font-semibold mt-0.5 truncate">
                  {formatTimestamp(metadata.capturedAt)}
                </span>
              </div>

              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-mono uppercase text-on-surface-variant font-medium">
                  Accuracy
                </span>
                <span className="text-xs text-on-surface font-semibold mt-0.5 truncate">
                  {metadata.gpsAccuracyMeters != null
                    ? `±${Math.round(metadata.gpsAccuracyMeters)}m`
                    : pillText}
                </span>
              </div>

              <div className="col-span-2 flex flex-col min-w-0 pt-2 border-t border-surface-container/60">
                <span className="text-[10px] font-mono uppercase text-on-surface-variant font-medium">
                  Location Area
                </span>
                <div className="mt-1 p-2.5 rounded-lg bg-surface-container-lowest border border-surface-container text-xs text-on-surface font-semibold leading-snug break-words">
                  {metadata.nearbyArea || "Verified Neighborhood Area"}
                </div>
                {(onRefreshLocation || hasLocation) && (
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    {onRefreshLocation && (
                      <button
                        type="button"
                        onClick={onRefreshLocation}
                        className="px-2.5 py-1.5 rounded-lg bg-surface-container text-primary text-[11px] font-semibold hover:bg-surface-container-high transition-colors flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[14px]">
                          refresh
                        </span>
                        <span>Recalculate location</span>
                      </button>
                    )}
                    {hasLocation && (
                      <button
                        type="button"
                        onClick={() => openExternalMap(metadata.latitude, metadata.longitude)}
                        className="px-2.5 py-1.5 rounded-lg bg-surface-container text-primary text-[11px] font-semibold hover:bg-surface-container-high transition-colors flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[14px]">
                          open_in_new
                        </span>
                        <span>View map</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5 pt-1">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[22px]">
                  {selectedOption ? selectedOption.icon : "category"}
                </span>
                <h2 className="text-base text-on-surface font-semibold">
                  {selectedOption ? selectedOption.title : "Choose category"}
                </h2>
              </div>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                {selectedOption
                  ? "Category confirmed. Tap any option below to change before submitting."
                  : "Please explicitly select a category below. Citizen classification is required."}
              </p>
            </div>

            {/* Category Selection Deck (Always visible, explicit choice mandatory) */}
            <div className="flex flex-col gap-2 pt-2 border-t border-surface-container/60">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-on-surface">
                  Select Cleanliness Category <span className="text-error font-bold">*</span>
                </span>
                <span className="font-mono text-[10px] text-on-surface-variant">
                  {selectedCat ? "Selected" : "Required"}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {CATEGORY_OPTIONS.map((cat) => {
                  const isSelected = selectedCat === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCat(cat.id)}
                      aria-pressed={isSelected}
                      className={`text-left p-3 rounded-xl shadow-sm flex items-start gap-3 transition-all ${
                        isSelected
                          ? "bg-primary text-on-primary ring-2 ring-primary ring-offset-2"
                          : "bg-surface-container-lowest text-on-surface hover:bg-surface-container-low border border-surface-container"
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                          isSelected
                            ? "bg-surface-container-lowest/20 text-on-primary"
                            : "bg-surface-container text-primary"
                        }`}
                      >
                        <span className="material-symbols-outlined text-[20px]">
                          {cat.icon}
                        </span>
                      </div>

                      <div className="flex flex-col min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold leading-snug">
                            {cat.title}
                          </span>
                          {isSelected ? (
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="font-mono text-[9px] uppercase tracking-wider bg-primary-fixed text-on-primary-fixed px-2 py-0.5 rounded-full font-semibold">
                                Selected
                              </span>
                              <span className="material-symbols-outlined text-[16px]">
                                check
                              </span>
                            </div>
                          ) : (
                            <div className="w-5 h-5 rounded-full border border-outline shrink-0"></div>
                          )}
                        </div>
                        <span
                          className={`text-[11px] leading-snug break-words mt-1 ${
                            isSelected
                              ? "text-primary-fixed"
                              : "text-on-surface-variant"
                          }`}
                        >
                          {cat.description}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Reassurance Banner */}
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-surface-container-low text-on-surface mt-1">
              <span className="material-symbols-outlined text-[20px] text-primary shrink-0 mt-0.5">
                sentiment_satisfied
              </span>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                <strong className="text-on-surface font-medium">
                  The citizen remains in control.
                </strong>{" "}
                Categories are selected by you, not automated AI guesses.
              </p>
            </div>

            {/* Confirmation CTA Row */}
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                disabled={!canSubmit}
                onClick={handleSubmit}
                className="w-full h-12 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors flex items-center justify-center gap-1.5 shadow-md active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <span className="material-symbols-outlined text-[18px] animate-spin">
                      sync
                    </span>
                    <span>Submitting report…</span>
                  </>
                ) : readiness.isAcquiring ? (
                  <>
                    <span className="material-symbols-outlined text-[18px] animate-spin">
                      sync
                    </span>
                    <span>Getting your location…</span>
                  </>
                ) : !readiness.isReady ? (
                  <>
                    <span className="material-symbols-outlined text-[18px]">
                      location_off
                    </span>
                    <span>Location fix required</span>
                  </>
                ) : !selectedCat ? (
                  <>
                    <span className="material-symbols-outlined text-[18px]">
                      category
                    </span>
                    <span>Select a category above to submit</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[18px]">
                      check_circle
                    </span>
                    <span>Submit Verified Report</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
