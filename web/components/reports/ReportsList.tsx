"use client";

import React from "react";
import Link from "next/link";
import { Header } from "../navigation/Header";
import { BottomNav } from "../navigation/BottomNav";
import { Report } from "@/types/report";
import { formatDateAndTime } from "@/lib/format-utils";

export type PageStatus = "loading" | "success" | "empty" | "error";

interface ReportsListProps {
  reports: Report[];
  status?: PageStatus;
  errorMessage?: string | null;
  onRetry?: () => void;
}

export function ReportsList({
  reports,
  status = "success",
  errorMessage,
  onRetry,
}: ReportsListProps) {
  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Header title="My Reports" subtitle="CivicLens Clean" showBack fallbackHref="/" />

      <main className="flex-1 flex flex-col relative w-full pt-16 pb-24 bg-surface max-w-md mx-auto">
        <div className="flex flex-col w-full px-4 pt-3 pb-6 gap-4">
          <div className="flex items-center justify-between">
            <h1 className="text-xl text-on-surface font-bold tracking-tight">
              Submitted Reports
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-primary font-mono text-[11px] font-semibold">
              {status === "loading" ? "Loading…" : `${reports.length} Records`}
            </span>
          </div>

          {/* LOADING SKELETON STATE */}
          {status === "loading" && (
            <div className="flex flex-col gap-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="w-full bg-surface-container-lowest rounded-2xl p-3.5 shadow-sm border border-surface-container-high flex gap-3.5 items-center animate-pulse"
                >
                  <div className="w-16 h-16 rounded-xl bg-surface-container-high shrink-0"></div>
                  <div className="flex flex-col flex-1 gap-2">
                    <div className="h-4 bg-surface-container-high rounded w-3/4"></div>
                    <div className="h-3 bg-surface-container-high rounded w-1/2"></div>
                    <div className="h-3 bg-surface-container-high rounded w-1/3 mt-1"></div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ERROR STATE */}
          {status === "error" && (
            <div className="w-full bg-error-container text-on-error-container rounded-2xl p-6 text-center flex flex-col items-center gap-3">
              <span className="material-symbols-outlined text-error text-[36px]">
                warning
              </span>
              <span className="text-sm font-semibold">
                Failed to load reports
              </span>
              <p className="text-xs text-on-error-container/80 max-w-xs">
                {errorMessage || "Could not fetch reports from database."}
              </p>
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="mt-2 px-4 py-2 rounded-xl bg-error text-on-error text-xs font-semibold hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 shadow-sm"
                >
                  <span className="material-symbols-outlined text-[16px]">refresh</span>
                  <span>Try again</span>
                </button>
              )}
            </div>
          )}

          {/* EMPTY STATE (ONLY WHEN STATUS IS EMPTY OR SUCCESS WITH 0 REPORTS) */}
          {(status === "empty" || (status === "success" && reports.length === 0)) && (
            <div className="w-full bg-surface-container-lowest rounded-2xl p-8 text-center flex flex-col items-center gap-3 border border-surface-container">
              <span className="material-symbols-outlined text-outline text-[32px]">
                inbox
              </span>
              <span className="text-sm font-semibold text-on-surface">
                No reports submitted yet
              </span>
              <p className="text-xs text-on-surface-variant max-w-xs leading-relaxed">
                Snap evidence of garbage or cleanliness issues in your area to
                help sanitation teams act.
              </p>
              <Link
                href="/report"
                className="mt-2 px-4 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors inline-flex items-center gap-2 shadow-sm"
              >
                <span className="material-symbols-outlined text-[18px]">
                  photo_camera
                </span>
                <span>Report an issue</span>
              </Link>
            </div>
          )}

          {/* LOADED SUCCESS DATA LIST */}
          {status === "success" && reports.length > 0 && (
            <div className="flex flex-col gap-3">
              {reports.map((report) => {
                const { dateStr, timeStr } = formatDateAndTime(report.capturedAt);
                return (
                  <Link
                    key={report.id}
                    href={`/reports/${report.id}`}
                    className="w-full bg-surface-container-lowest rounded-2xl p-3.5 shadow-sm border border-surface-container-high flex gap-3.5 items-center hover:bg-surface-container-low transition-colors cursor-pointer group active:scale-[0.99]"
                  >
                    {report.image && (report.image.startsWith("data:") || report.image.startsWith("http")) ? (
                      <img
                        src={report.image}
                        alt={report.categoryLabel}
                        className="w-16 h-16 rounded-xl object-cover shrink-0 bg-surface-variant"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-surface-container-low flex items-center justify-center shrink-0 text-on-surface-variant border border-surface-container">
                        <span className="material-symbols-outlined text-[24px]">image</span>
                      </div>
                    )}

                    <div className="flex flex-col min-w-0 flex-1 justify-between h-16">
                      <div className="flex items-start justify-between gap-1">
                        <div className="flex flex-col min-w-0">
                          <span className="text-sm font-semibold text-on-surface truncate group-hover:text-primary transition-colors">
                            {report.categoryLabel}
                          </span>
                          <span className="text-xs text-on-surface-variant truncate">
                            {report.gpsAccuracyMeters != null
                              ? `Captured · ±${Math.round(report.gpsAccuracyMeters)}m`
                              : "Device location recorded"}
                          </span>
                        </div>
                        <div className="px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant font-mono text-[10px] shrink-0 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                          <span>{report.status}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-on-surface-variant pt-1 border-t border-surface-container">
                        <span className="font-mono text-[10px]">
                          ID: {report.id}
                        </span>
                        <div className="flex flex-col items-end text-right font-mono text-[10px] leading-tight text-on-surface-variant">
                          <span>{dateStr}</span>
                          {timeStr && <span>{timeStr}</span>}
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
