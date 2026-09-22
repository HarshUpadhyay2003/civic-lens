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
              <img
                src={image}
                alt="Actual captured field evidence"
                className="w-full h-full object-cover object-center"
              />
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

              {/* Location Placeholder Overlay */}
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 p-2.5 rounded-xl bg-on-surface/80 backdrop-blur-md text-surface-bright">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="material-symbols-outlined text-[15px] text-primary-fixed shrink-0">
                    location_on
                  </span>
                  <span className="font-mono text-[10px] truncate tracking-wide">
                    Location will be captured from your device
                  </span>
                </div>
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
              <span className="font-mono text-[10px] text-on-surface-variant bg-surface-container px-2 py-0.5 rounded-full">
                AI analysis available in next stage
              </span>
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
                Select or confirm the appropriate category for this captured evidence before submitting.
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
