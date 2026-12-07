"use client";

import React from "react";
import Link from "next/link";
import { Header } from "../navigation/Header";
import { Report } from "@/types/report";
import { formatTimestamp, getReportDisplayId, getReportLocationLabel } from "@/lib/format-utils";
import { isTestReport } from "@/lib/gps-test-store";

interface ReportConfirmationProps {
  report: Report;
  onDone: () => void;
}

export function ReportConfirmation({ report, onDone }: ReportConfirmationProps) {
  const hasLocation = report.latitude != null && report.longitude != null;
  const displayId = getReportDisplayId(report);
  const locationLabel = getReportLocationLabel(report);

  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Header
        title="Report Received"
        subtitle={`Ref: ${displayId}`}
        showBack
        onBack={onDone}
        fallbackHref="/"
      />

      <main className="flex-1 flex flex-col items-center justify-center relative w-full px-4 pt-20 pb-12 bg-surface max-w-md mx-auto text-center">
        <div className="w-full bg-surface-container-lowest rounded-3xl p-6 shadow-md flex flex-col items-center gap-5 border border-surface-container-high">
          {/* Success Check Icon */}
          <div className="w-16 h-16 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shadow-sm">
            <span className="material-symbols-outlined text-[36px]">
              check_circle
            </span>
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/25 font-mono text-[10px] font-semibold uppercase tracking-wider">
                Reported
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white border border-slate-800 font-mono text-[10px] font-bold uppercase tracking-wider shadow-xs">
                TEST PILOT
              </span>
            </div>
            <h1 className="text-xl text-on-surface font-bold tracking-tight">
              Report received
            </h1>
            <p className="text-xs text-on-surface-variant leading-relaxed max-w-xs">
              Your evidence report has been submitted to CivicLens.
            </p>
          </div>

          {/* Report Summary Card */}
          <div className="w-full bg-surface-container-low rounded-2xl p-4 flex flex-col gap-3 text-left border border-surface-container">
            <div className="flex items-center gap-3">
              {report.image && (report.image.startsWith("data:") || report.image.startsWith("http")) ? (
                <img
                  src={report.image}
                  alt={report.categoryLabel}
                  className="w-14 h-14 rounded-xl object-cover shrink-0 bg-surface-variant"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-surface-container flex items-center justify-center shrink-0 text-on-surface-variant border border-surface-container-high">
                  <span className="material-symbols-outlined text-[20px]">image</span>
                </div>
              )}
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-semibold text-on-surface truncate">
                  {report.categoryLabel}
                </span>
                <span className="text-[11px] text-on-surface-variant truncate">
                  {locationLabel}
                </span>
                <span className="font-mono text-[10px] text-primary font-medium mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span>ID: {displayId} · {formatTimestamp(report.capturedAt)}</span>
                  {isTestReport(report) && (
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold tracking-wider uppercase bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                      TEST DATA
                    </span>
                  )}
                </span>
              </div>
            </div>

            {/* Location Area Details (No raw numeric coordinates) */}
            {hasLocation && (
              <div className="pt-2 border-t border-surface-container/80 flex items-center justify-between gap-2">
                <div className="flex flex-col min-w-0">
                  <span className="text-[10px] font-mono text-on-surface-variant uppercase">
                    Location Area
                  </span>
                  <span className="text-xs text-on-surface font-semibold truncate">
                    {locationLabel}
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold flex items-center gap-1 shrink-0">
                  <span className="material-symbols-outlined text-[14px]">verified</span>
                  <span>Verified</span>
                </span>
              </div>
            )}
          </div>

          {/* Test Pilot Evaluation Notice */}
          <div className="w-full rounded-xl p-3 bg-slate-100 border border-slate-300 text-left flex items-start gap-2">
            <span className="material-symbols-outlined text-[16px] text-slate-900 shrink-0 mt-0.5">
              info
            </span>
            <p className="text-[11px] text-slate-700 leading-snug">
              <strong className="text-slate-900 font-semibold">Test Pilot:</strong>{" "}
              Submissions in this test pilot are for evaluation only and are not yet dispatched to municipal authorities.
            </p>
          </div>

          {/* Action CTAs: Primary = Return Home (/), Secondary = View Reports (/reports) */}
          <div className="flex flex-col w-full gap-2 pt-2">
            <Link
              href="/"
              className="w-full h-12 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors flex items-center justify-center gap-2 shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]">
                home
              </span>
              <span>Return Home</span>
            </Link>

            <Link
              href="/reports"
              className="w-full h-12 rounded-xl bg-surface-container text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">
                assignment
              </span>
              <span>View Reports</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
