"use client";

import React from "react";
import Link from "next/link";
import { Header } from "../navigation/Header";
import { Report } from "@/types/report";

interface ReportConfirmationProps {
  report: Report;
  onDone: () => void;
}

export function ReportConfirmation({ report, onDone }: ReportConfirmationProps) {
  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Header title="Report Received" subtitle="CivicLens Clean" />

      <main className="flex-1 flex flex-col items-center justify-center relative w-full px-4 pt-20 pb-12 bg-surface max-w-md mx-auto text-center">
        <div className="w-full bg-surface-container-lowest rounded-3xl p-6 shadow-md flex flex-col items-center gap-5 border border-surface-container-high">
          {/* Success Check Icon */}
          <div className="w-16 h-16 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shadow-sm">
            <span className="material-symbols-outlined text-[36px]">
              check_circle
            </span>
          </div>

          <div className="flex flex-col items-center gap-1">
            <h1 className="text-xl text-on-surface font-bold tracking-tight">
              Report received
            </h1>
            <p className="text-xs text-on-surface-variant leading-relaxed max-w-xs">
              Your evidence has been added to the cleanliness system.
            </p>
          </div>

          {/* Incident Summary Card */}
          <div className="w-full bg-surface-container-low rounded-2xl p-4 flex items-center gap-3 text-left border border-surface-container">
            <img
              src={report.image}
              alt={report.categoryLabel}
              className="w-14 h-14 rounded-xl object-cover shrink-0"
            />
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-on-surface truncate">
                {report.categoryLabel}
              </span>
              <span className="text-[11px] text-on-surface-variant truncate">
                Location will be captured from device
              </span>
              <span className="font-mono text-[10px] text-primary font-medium mt-0.5">
                ID: {report.id} · {report.capturedAt}
              </span>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-col w-full gap-2 pt-2">
            <Link
              href="/reports"
              className="w-full h-12 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors flex items-center justify-center gap-2 shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]">
                assignment
              </span>
              <span>View my reports</span>
            </Link>

            <button
              onClick={onDone}
              className="w-full h-12 rounded-xl bg-surface-container text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">
                home
              </span>
              <span>Return to Home</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
