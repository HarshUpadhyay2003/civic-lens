"use client";

import React from "react";
import Link from "next/link";
import { Header } from "../navigation/Header";
import { BottomNav } from "../navigation/BottomNav";
import { Report } from "@/types/report";
import { formatDateAndTime } from "@/lib/format-utils";
import { openExternalMap } from "@/lib/map-utils";
import { DebugLatencyPanel } from "../debug/DebugLatencyPanel";

interface ReportDetailProps {
  report: Report;
  onBack?: () => void;
}

export function ReportDetail({ report, onBack }: ReportDetailProps) {
  const hasLocation = report.latitude != null && report.longitude != null;
  const posTiming = formatDateAndTime(report.positionTimestamp);
  const capturedTiming = formatDateAndTime(report.capturedAt);
  const submittedTiming = formatDateAndTime(report.submittedAt);

  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Header
        title="Report Detail"
        subtitle={`ID: ${report.id}`}
        showBack
        onBack={onBack}
        fallbackHref="/reports"
      />

      <main className="flex-1 flex flex-col relative w-full pt-16 pb-24 bg-surface max-w-md mx-auto">
        <div className="flex flex-col w-full px-4 pt-3 pb-6 gap-4">
          {/* Header Status Row */}
          <div className="flex items-center justify-end">
            <div className="px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container font-mono text-xs font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-secondary"></span>
              <span>{report.status}</span>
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

          {/* Location Telemetry Section */}
          <div className="rounded-2xl p-5 bg-surface-container-lowest shadow-md flex flex-col gap-3.5 border border-surface-container-high">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-primary">
                <span className="material-symbols-outlined text-[20px]">
                  location_on
                </span>
                <span className="text-base text-on-surface font-bold tracking-tight">
                  Location & Telemetry
                </span>
              </div>
              <span className="font-mono text-[10px] text-on-surface-variant bg-surface-container px-2.5 py-0.5 rounded-full font-medium">
                Device location
              </span>
            </div>

            <div className="flex flex-col gap-2.5 p-3.5 rounded-xl bg-surface-container-low border border-surface-container/80">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col min-w-0">
                  <span className="text-[10px] font-mono uppercase text-on-surface-variant font-medium">
                    Latitude
                  </span>
                  <span className="font-mono text-xs font-semibold text-on-surface mt-0.5 select-all break-all">
                    {report.latitude != null ? String(report.latitude) : "Not available"}
                  </span>
                </div>

                <div className="flex flex-col min-w-0">
                  <span className="text-[10px] font-mono uppercase text-on-surface-variant font-medium">
                    Longitude
                  </span>
                  <span className="font-mono text-xs font-semibold text-on-surface mt-0.5 select-all break-all">
                    {report.longitude != null ? String(report.longitude) : "Not available"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-surface-container/60">
                <div className="flex flex-col min-w-0">
                  <span className="text-[10px] font-mono uppercase text-on-surface-variant font-medium">
                    GPS Accuracy
                  </span>
                  <span className="font-mono text-xs font-semibold text-on-surface mt-0.5 truncate">
                    {report.gpsAccuracyMeters != null
                      ? `±${report.gpsAccuracyMeters} m`
                      : "Not available"}
                  </span>
                </div>

                <div className="flex flex-col min-w-0">
                  <span className="text-[10px] font-mono uppercase text-on-surface-variant font-medium">
                    Location Source
                  </span>
                  <span className="font-mono text-xs font-semibold text-on-surface mt-0.5 capitalize truncate">
                    {report.locationSource
                      ? report.locationSource === "device_geolocation"
                        ? "Device location"
                        : report.locationSource.replace(/_/g, " ")
                      : "Not available"}
                  </span>
                </div>
              </div>

              {hasLocation && (
                <div className="pt-2 border-t border-surface-container/60 flex justify-end">
                  <button
                    type="button"
                    onClick={() => openExternalMap(report.latitude, report.longitude)}
                    className="px-3.5 py-1.5 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors flex items-center gap-1.5 shadow-sm active:scale-95"
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      open_in_new
                    </span>
                    <span>View location</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Timing Metadata Section */}
          <div className="rounded-2xl p-5 bg-surface-container-lowest shadow-md flex flex-col gap-3.5 border border-surface-container-high">
            <div className="flex items-center gap-2 text-primary">
              <span className="material-symbols-outlined text-[20px]">
                schedule
              </span>
              <span className="text-base text-on-surface font-bold tracking-tight">
                Timing Details
              </span>
            </div>

            <div className="flex flex-col gap-3 p-3.5 rounded-xl bg-surface-container-low border border-surface-container/80 text-xs">
              {/* GPS Position Timestamp */}
              <div className="flex flex-col min-w-0 gap-0.5">
                <span className="text-[10px] font-mono uppercase text-on-surface-variant font-medium">
                  GPS Position Timestamp
                </span>
                {report.positionTimestamp ? (
                  <div className="flex flex-col font-mono text-xs font-semibold text-on-surface">
                    <span>{posTiming.dateStr}</span>
                    {posTiming.timeStr && (
                      <span className="text-on-surface-variant text-[11px] mt-0.5 font-normal">
                        {posTiming.timeStr}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="font-mono text-xs font-semibold text-on-surface">Not available</span>
                )}
              </div>

              {/* Captured Timestamp */}
              <div className="flex flex-col min-w-0 gap-0.5 pt-2.5 border-t border-surface-container/60">
                <span className="text-[10px] font-mono uppercase text-on-surface-variant font-medium">
                  Captured Timestamp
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
                  Submitted Timestamp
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

          {/* Temporary Latency & Diagnostic Panel */}
          <DebugLatencyPanel diagnostic={report.diagnosticTiming} />

          {/* Citizen Confirmation Reassurance */}
          <div className="rounded-2xl p-4 bg-surface-container-low flex items-start gap-3 border border-surface-container">
            <span className="material-symbols-outlined text-secondary shrink-0 text-[22px] mt-0.5">
              verified_user
            </span>
            <div className="flex flex-col">
              <span className="text-xs text-on-surface font-semibold">
                Citizen Confirmed Report
              </span>
              <span className="text-[12px] text-on-surface-variant leading-relaxed mt-0.5">
                This report is saved locally on your device with real camera and GPS evidence.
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
            <span>Return to My Reports</span>
          </Link>
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
