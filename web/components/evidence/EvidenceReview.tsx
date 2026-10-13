"use client";

import React, { useState } from "react";
import { Header } from "../navigation/Header";
import { CATEGORY_OPTIONS } from "@/lib/constants";
import { EvidenceMetadata, ReportCategory } from "@/types/report";
import { formatTimestamp, formatLocationStatus } from "@/lib/format-utils";
import { formatCoordinates, openExternalMap } from "@/lib/map-utils";

interface EvidenceReviewProps {
  image: string;
  metadata: EvidenceMetadata;
  onSubmit: (category: ReportCategory, categoryLabel: string) => void;
  onBack: () => void;
  onRetryLocation?: () => void;
  isSubmitting?: boolean;
}

export function EvidenceReview({
  image,
  metadata,
  onSubmit,
  onBack,
  onRetryLocation,
  isSubmitting = false,
}: EvidenceReviewProps) {
  const [selectedCat, setSelectedCat] =
    useState<ReportCategory>("garbage-accumulation");
  const [showCatSelector, setShowCatSelector] = useState<boolean>(false);

  const selectedOption =
    CATEGORY_OPTIONS.find((c) => c.id === selectedCat) || CATEGORY_OPTIONS[0];

  const { pillText, warningText } = formatLocationStatus(
    metadata.locationStatus,
    metadata.gpsAccuracyMeters
  );

  const handleSubmit = () => {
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
              <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-on-surface/75 backdrop-blur-md text-surface-bright">
                <span className="material-symbols-outlined text-[14px] text-primary-fixed">
                  photo_camera
                </span>
                <span className="font-mono text-[10px] tracking-wide">
                  CAPTURED EVIDENCE
                </span>
              </div>

              {/* Real Location Overlay Badge */}
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 p-2.5 rounded-xl bg-on-surface/80 backdrop-blur-md text-surface-bright">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="material-symbols-outlined text-[15px] text-primary-fixed shrink-0">
                    {metadata.locationStatus === "SUCCESS" || metadata.locationStatus === "LOW_ACCURACY"
                      ? "location_on"
                      : "location_off"}
                  </span>
                  <span className="font-mono text-[10px] truncate tracking-wide">
                    {pillText}
                  </span>
                </div>
                {metadata.gpsAccuracyMeters != null && (
                  <span className="font-mono text-[10px] bg-primary-fixed/20 text-primary-fixed px-2 py-0.5 rounded-full shrink-0 font-semibold">
                    ±{Math.round(metadata.gpsAccuracyMeters)}m
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Location Retry Banner if Location Access Denied or Timed Out */}
          {metadata.locationStatus === "PERMISSION_DENIED" && (
            <div className="rounded-2xl p-4 bg-error-container text-on-error-container flex items-center justify-between gap-2 border border-error/30">
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-semibold">Location access needed</span>
                <span className="text-[11px] opacity-90 leading-tight">
                  Location access is needed to attach evidence to the correct place.
                </span>
              </div>
              {onRetryLocation && (
                <button
                  onClick={onRetryLocation}
                  className="px-3 py-1.5 rounded-xl bg-error text-on-error text-xs font-semibold shrink-0 shadow-sm"
                >
                  Try again
                </button>
              )}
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
                Real Device Telemetry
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
                    ? `±${Math.round(metadata.gpsAccuracyMeters)}m (${metadata.locationSource})`
                    : pillText}
                </span>
              </div>

              <div className="col-span-2 flex flex-col min-w-0 pt-1 border-t border-surface-container/60">
                <span className="text-[10px] font-mono uppercase text-on-surface-variant font-medium">
                  Coordinates
                </span>
                <div className="flex items-center justify-between gap-2 mt-0.5">
                  <span className="font-mono text-xs text-on-surface font-semibold truncate">
                    {formatCoordinates(metadata.latitude, metadata.longitude)}
                  </span>
                  {hasLocation && (
                    <button
                      type="button"
                      onClick={() => openExternalMap(metadata.latitude, metadata.longitude)}
                      className="px-2 py-1 rounded-lg bg-surface-container text-primary text-[11px] font-semibold hover:bg-surface-container-high transition-colors shrink-0 flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        open_in_new
                      </span>
                      <span>View location</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1 pt-1">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[22px]">
                  {selectedOption.icon}
                </span>
                <h2 className="text-base text-on-surface font-semibold">
                  {selectedOption.title}
                </h2>
              </div>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Confirm or change the category for this captured evidence before submitting.
              </p>
            </div>

            {/* Reassurance Banner */}
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-surface-container-low text-on-surface">
              <span className="material-symbols-outlined text-[20px] text-primary shrink-0 mt-0.5">
                sentiment_satisfied
              </span>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                <strong className="text-on-surface font-medium">
                  The citizen remains in control.
                </strong>{" "}
                Confirm the category before submitting your evidence.
              </p>
            </div>

            {/* Confirmation CTA Row */}
            <div className="flex flex-col gap-2 pt-2">
              <p className="text-sm text-on-surface font-semibold text-center">
                Does this look right?
              </p>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCatSelector(!showCatSelector)}
                  className="h-11 px-3 rounded-xl bg-surface-container text-primary text-xs font-semibold hover:bg-surface-container-high transition-colors flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.99]"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    tune
                  </span>
                  <span>Change category</span>
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSubmit}
                  className="h-11 px-3 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <span className="material-symbols-outlined text-[18px] animate-spin">
                        sync
                      </span>
                      <span>Submitting…</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-[18px]">
                        check_circle
                      </span>
                      <span>Yes, looks right</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Category Selector Accordion */}
          {showCatSelector && (
            <div className="flex flex-col gap-3 rounded-2xl p-4 bg-surface-container-lowest shadow-md border border-surface-container-high">
              <div className="flex items-center justify-between">
                <span className="text-sm text-on-surface font-semibold">
                  Select or reassign category
                </span>
                <span className="font-mono text-[10px] text-on-surface-variant">
                  7 Options
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {CATEGORY_OPTIONS.map((cat) => {
                  const isSelected = selectedCat === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedCat(cat.id);
                        setShowCatSelector(false);
                      }}
                      className={`text-left p-3 rounded-xl shadow-sm flex items-center justify-between transition-all ${
                        isSelected
                          ? "bg-primary text-on-primary"
                          : "bg-surface-container-lowest text-on-surface hover:bg-surface-container-low border border-surface-container"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected
                              ? "bg-surface-container-lowest/20 text-on-primary"
                              : "bg-surface-container text-primary"
                          }`}
                        >
                          <span className="material-symbols-outlined text-[20px]">
                            {cat.icon}
                          </span>
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-semibold truncate">
                            {cat.title}
                          </span>
                          <span
                            className={`text-[11px] truncate ${
                              isSelected
                                ? "text-primary-fixed"
                                : "text-on-surface-variant"
                            }`}
                          >
                            {cat.description}
                          </span>
                        </div>
                      </div>

                      {isSelected && (
                        <div className="flex items-center gap-1.5 shrink-0 pl-2">
                          <span className="font-mono text-[9px] uppercase tracking-wider bg-primary-fixed text-on-primary-fixed px-2 py-0.5 rounded-full font-semibold">
                            Selected
                          </span>
                          <span className="material-symbols-outlined text-[18px]">
                            check
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
