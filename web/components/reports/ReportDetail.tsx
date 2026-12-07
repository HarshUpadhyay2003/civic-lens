"use client";

import React from "react";
import Link from "next/link";
import { Header } from "../navigation/Header";
import { BottomNav } from "../navigation/BottomNav";
import { Report } from "@/types/report";
import { formatDateAndTime, getReportLocationLabel, getReportDisplayId } from "@/lib/format-utils";
import { isTestReport } from "@/lib/gps-test-store";
import { getStatusConfig } from "@/lib/status-utils";

interface ReportDetailProps {
  report: Report;
  onBack?: () => void;
}

export function ReportDetail({ report, onBack }: ReportDetailProps) {
  const hasLocation = report.latitude != null && report.longitude != null;
  const capturedTiming = formatDateAndTime(report.capturedAt);
  const submittedTiming = formatDateAndTime(report.submittedAt);
  const statusCfg = getStatusConfig(report.status);
  const locationLabel = getReportLocationLabel(report);
  const displayId = getReportDisplayId(report);

  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Header
        title="Report Details"
        subtitle={`Ref: ${displayId}`}
        showBack
        onBack={onBack}
        fallbackHref="/reports"
      />

      <main className="flex-1 flex flex-col relative w-full pt-16 pb-24 bg-surface max-w-md mx-auto">
        <div className="flex flex-col w-full px-4 pt-3 pb-6 gap-4">
          {/* Header Status & Identity Row */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-on-surface-variant font-semibold">
              Report #{displayId}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {isTestReport(report) && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                  TEST DATA
                </span>
              )}
              <div className={`px-3 py-1 rounded-full font-mono text-xs font-semibold flex items-center gap-1.5 ${statusCfg.badgeClass}`}>
                <span className={`w-2 h-2 rounded-full ${statusCfg.dotColor}`}></span>
                <span>{statusCfg.label}</span>
              </div>
            </div>
          </div>

          {/* Full Evidence Image Container */}
          <div className="relative w-full rounded-2xl overflow-hidden shadow-md bg-surface-container-lowest border border-surface-container-high">
            <div className="relative w-full min-h-[220px] max-h-[360px] aspect-[4/3] bg-surface-variant overflow-hidden flex items-center justify-center">
              {report.image && (report.image.startsWith("data:") || report.image.startsWith("http")) ? (
                <img
                  src={report.image}
                  alt={report.categoryLabel || "Report Evidence"}
                  className="w-full h-full object-cover object-center"
                  onError={(e) => {
                    // Fallback on load failure
                    (e.target as HTMLElement).style.display = "none";
                  }}
                />
              ) : (
                <div className="flex flex-col items-center justify-center p-6 text-center text-on-surface-variant">
                  <span className="material-symbols-outlined text-[40px] text-outline mb-1">
                    broken_image
                  </span>
                  <span className="text-xs font-semibold">Evidence image unavailable</span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-on-surface/80 via-transparent to-transparent pointer-events-none"></div>

              {/* Overlay Category Pill */}
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 p-3 rounded-xl bg-on-surface/85 backdrop-blur-md text-surface-bright shadow-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="material-symbols-outlined text-[20px] text-primary-fixed shrink-0">
                    delete_sweep
                  </span>
                  <span className="text-sm font-bold truncate tracking-tight">
                    {report.categoryLabel || "Not available"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Simplified Citizen Location Card */}
          <div className="rounded-2xl p-5 bg-surface-container-lowest shadow-md flex flex-col gap-3.5 border border-surface-container-high">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-primary">
                <span className="material-symbols-outlined text-[20px]">
                  location_on
                </span>
                <span className="text-base text-on-surface font-bold tracking-tight">
                  Location Overview
                </span>
              </div>
              {hasLocation && (
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2.5 py-0.5 rounded-full font-semibold border border-emerald-500/20">
                  <span className="material-symbols-outlined text-[13px]">verified</span>
                  <span>Location Verified</span>
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2 p-3.5 rounded-xl bg-surface-container-low border border-surface-container/80">
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-mono uppercase text-on-surface-variant font-medium">
                  Approximate Neighborhood Area
                </span>
                <span className="text-sm font-semibold text-on-surface mt-0.5">
                  {locationLabel}
                </span>
              </div>
              <p className="text-[11px] text-on-surface-variant leading-relaxed pt-1 border-t border-surface-container/60">
                Exact geographic coordinates are protected for citizen privacy and shared with authorized sanitation crews.
              </p>
            </div>
          </div>

          {/* Timing & Submission Details */}
          <div className="rounded-2xl p-5 bg-surface-container-lowest shadow-md flex flex-col gap-3.5 border border-surface-container-high">
            <div className="flex items-center gap-2 text-primary">
              <span className="material-symbols-outlined text-[20px]">
                schedule
              </span>
              <span className="text-base text-on-surface font-bold tracking-tight">
                Report Timeline
              </span>
            </div>

            <div className="flex flex-col gap-3 p-3.5 rounded-xl bg-surface-container-low border border-surface-container/80 text-xs">
              {/* Captured Timestamp */}
              <div className="flex flex-col min-w-0 gap-0.5">
                <span className="text-[10px] font-mono uppercase text-on-surface-variant font-medium">
                  Evidence Captured At
                </span>
                {report.capturedAt ? (
                  <div className="flex flex-col font-mono text-xs font-semibold text-on-surface">
                    <span>{capturedTiming.dateStr}</span>
                    {capturedTiming.timeStr && (
                      <span className="text-on-surface-variant text-[11px] mt-0.5 font-normal">
                        {capturedTiming.timeStr}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="font-mono text-xs font-semibold text-on-surface">Not available</span>
                )}
              </div>

              {/* Submitted Timestamp */}
              <div className="flex flex-col min-w-0 gap-0.5 pt-2.5 border-t border-surface-container/60">
                <span className="text-[10px] font-mono uppercase text-on-surface-variant font-medium">
                  Report Received By CivicLens
                </span>
                {report.submittedAt ? (
                  <div className="flex flex-col font-mono text-xs font-semibold text-on-surface">
                    <span>{submittedTiming.dateStr}</span>
                    {submittedTiming.timeStr && (
                      <span className="text-on-surface-variant text-[11px] mt-0.5 font-normal">
                        {submittedTiming.timeStr}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="font-mono text-xs font-semibold text-on-surface">Not available</span>
                )}
              </div>
            </div>
          </div>

          {/* Status Description Banner */}
          <div className="rounded-2xl p-4 bg-surface-container-low flex items-start gap-3 border border-surface-container">
            <span className="material-symbols-outlined text-primary shrink-0 text-[22px] mt-0.5">
              info
            </span>
            <div className="flex flex-col">
              <span className="text-xs text-on-surface font-semibold">
                Status: {statusCfg.label}
              </span>
              <span className="text-[12px] text-on-surface-variant leading-relaxed mt-0.5">
                {statusCfg.description}
              </span>
            </div>
          </div>

          {/* Back Action */}
          <Link
            href="/reports"
            className="w-full h-12 rounded-xl bg-surface-container text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors flex items-center justify-center gap-2 active:scale-95 shadow-sm"
          >
            <span className="material-symbols-outlined text-[18px]">
              arrow_back
            </span>
            <span>Return to Reports</span>
          </Link>
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
