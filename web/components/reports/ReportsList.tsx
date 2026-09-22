"use client";

import React from "react";
import Link from "next/link";
import { Header } from "../navigation/Header";
import { BottomNav } from "../navigation/BottomNav";
import { Report } from "@/types/report";

interface ReportsListProps {
  reports: Report[];
}

export function ReportsList({ reports }: ReportsListProps) {
  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Header title="My Reports" subtitle="CivicLens Clean" />

      <main className="flex-1 flex flex-col relative w-full pt-16 pb-24 bg-surface max-w-md mx-auto">
        <div className="flex flex-col w-full px-4 pt-3 pb-6 gap-4">
          <div className="flex items-center justify-between">
            <h1 className="text-xl text-on-surface font-bold tracking-tight">
              Submitted Reports
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-primary font-mono text-[11px] font-semibold">
              {reports.length} Records
            </span>
          </div>

          {reports.length === 0 ? (
            <div className="w-full bg-surface-container-lowest rounded-2xl p-8 text-center flex flex-col items-center gap-3 border border-surface-container">
              <span className="material-symbols-outlined text-outline text-[32px]">
                inbox
              </span>
              <span className="text-sm font-semibold text-on-surface">
                No reports submitted yet
              </span>
              <p className="text-xs text-on-surface-variant max-w-xs">
                Snap evidence of garbage or cleanliness issues in your area to
                help sanitation teams act.
              </p>
              <Link
                href="/report"
                className="mt-2 px-4 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors inline-flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">
                  photo_camera
                </span>
                <span>Report an issue</span>
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {reports.map((report) => (
                <div
                  key={report.id}
                  className="w-full bg-surface-container-lowest rounded-2xl p-3.5 shadow-sm border border-surface-container-high flex gap-3.5 items-start"
                >
                  <img
                    src={report.image}
                    alt={report.categoryLabel}
                    className="w-20 h-20 rounded-xl object-cover shrink-0 bg-surface-variant"
                  />

                  <div className="flex flex-col min-w-0 flex-1 justify-between h-20">
                    <div className="flex items-start justify-between gap-1">
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-semibold text-on-surface truncate">
                          {report.categoryLabel}
                        </span>
                        <span className="text-xs text-on-surface-variant truncate">
                          Location pending device GPS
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
                      <span className="font-mono text-[10px]">
                        {report.capturedAt}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
