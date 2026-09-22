"use client";

import React, { useState } from "react";
import { Header } from "../navigation/Header";
import { CATEGORY_OPTIONS } from "@/lib/constants";
import { ReportCategory } from "@/types/report";

interface EvidenceReviewProps {
  image: string;
  onSubmit: (category: ReportCategory, categoryLabel: string) => void;
  onBack: () => void;
}

export function EvidenceReview({
  image,
  onSubmit,
  onBack,
}: EvidenceReviewProps) {
  const [selectedCat, setSelectedCat] =
    useState<ReportCategory>("garbage-accumulation");
  const [showCatSelector, setShowCatSelector] = useState<boolean>(false);

  const selectedOption =
    CATEGORY_OPTIONS.find((c) => c.id === selectedCat) || CATEGORY_OPTIONS[0];

  const handleSubmit = () => {
    onSubmit(selectedCat, selectedOption.title);
  };

  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Header
        title="File Incident"
        subtitle="CivicLens Citizen Audit"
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
                Step 2 of 3 · Incident Verification
              </span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-highest text-primary font-mono text-[10px] font-semibold">
              Live Audit
            </span>
          </div>

          {/* Real Captured Evidence Image Card */}
          <div className="relative w-full rounded-2xl overflow-hidden shadow-md bg-surface-container-lowest border border-surface-container-high">
            <div className="relative aspect-[4/3] w-full overflow-hidden">
              <img
                src={image}
                alt="Actual captured field evidence"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-on-surface/80 via-transparent to-transparent pointer-events-none"></div>

              {/* REAL EVIDENCE Badge */}
              <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-on-surface/75 backdrop-blur-md text-surface-bright">
                <span className="material-symbols-outlined text-[14px] text-primary-fixed">
                  photo_camera
                </span>
                <span className="font-mono text-[10px] tracking-wide">
                  REAL CAPTURED EVIDENCE
                </span>
              </div>

              {/* Geo & Timestamp Overlay */}
              <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-on-surface/80 backdrop-blur-md text-surface-bright">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="material-symbols-outlined text-[15px] text-primary-fixed shrink-0">
                    location_on
                  </span>
                  <span className="font-mono text-[10px] truncate tracking-wide">
                    Sector 12 (Live GPS in V0.2)
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[10px] text-surface-variant">
                    Just captured
                  </span>
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary-fixed animate-pulse"></span>
                </div>
              </div>
            </div>

            {/* Sensor Data Ribbon */}
            <div className="p-2.5 bg-surface-container-low flex items-center justify-around text-center border-t border-surface-container">
              <div className="flex flex-col items-center">
                <span className="text-[9px] uppercase tracking-wider text-on-surface-variant font-semibold">
                  Source Device
                </span>
                <span className="font-mono text-[11px] text-on-surface">
                  Mobile Camera / PWA
                </span>
              </div>
              <div className="h-6 w-px bg-surface-variant"></div>
              <div className="flex flex-col items-center">
                <span className="text-[9px] uppercase tracking-wider text-on-surface-variant font-semibold">
                  Geo Tracking
                </span>
                <span className="font-mono text-[11px] text-on-surface">
                  Pending V0.2
                </span>
              </div>
              <div className="h-6 w-px bg-surface-variant"></div>
              <div className="flex flex-col items-center">
                <span className="text-[9px] uppercase tracking-wider text-on-surface-variant font-semibold">
                  Evidence Status
                </span>
                <span className="font-mono text-[11px] text-secondary font-medium">
                  Verified Capture
                </span>
              </div>
            </div>
          </div>

          {/* Evidence Insight Card */}
          <div className="rounded-2xl p-5 bg-surface-container-lowest shadow-md flex flex-col gap-4 border border-surface-container-high">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-primary">
                <span className="material-symbols-outlined text-[20px]">
                  auto_awesome
                </span>
                <span className="text-base text-primary font-bold tracking-tight">
                  Evidence insight
                </span>
              </div>
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-mono text-[10px] font-semibold">
                <span>V0.1</span>
                <span className="text-[9px] uppercase">Demo Baseline</span>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[22px]">
                  {selectedOption.icon}
                </span>
                <h2 className="text-base text-on-surface font-semibold">
                  {selectedOption.title}
                </h2>
              </div>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Confirm or update the cleanliness category for this captured
                evidence before submitting.
              </p>
            </div>

            {/* Signal Checks */}
            <div className="flex flex-col gap-2 pt-1">
              <span className="text-[10px] uppercase tracking-wider text-on-surface-variant font-semibold">
                Captured Evidence Checks
              </span>
              <div className="grid grid-cols-1 gap-2">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container-low">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-secondary text-[18px]">
                      verified
                    </span>
                    <span className="text-xs text-on-surface">
                      Photo availability
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-medium text-secondary">
                    Captured · Ready ✓
                  </span>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container-low">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-secondary text-[18px]">
                      category
                    </span>
                    <span className="text-xs text-on-surface">
                      Category assigned
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-medium text-on-surface">
                    {selectedOption.title}
                  </span>
                </div>
              </div>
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
                You confirm the category before this report is submitted to the
                cleanliness system.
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
                  onClick={handleSubmit}
                  className="h-11 px-3 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.99]"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    check_circle
                  </span>
                  <span>Yes, looks right</span>
                </button>
              </div>
            </div>
          </div>

          {/* Category Selector Drawer / Accordion */}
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
