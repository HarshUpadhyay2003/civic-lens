"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Header } from "../navigation/Header";
import { BottomNav } from "../navigation/BottomNav";
import { Report } from "@/types/report";
import { formatTimestamp } from "@/lib/format-utils";
import { formatCoordinates, openExternalMap } from "@/lib/map-utils";

interface MapViewPlaceholderProps {
  reports: Report[];
}

export function MapViewPlaceholder({ reports }: MapViewPlaceholderProps) {
  const [selectedReport, setSelectedReport] = useState<Report | null>(
    reports[0] || null
  );

  const hasLocation =
    selectedReport?.latitude != null && selectedReport?.longitude != null;

  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Header title="Cleanliness Map" subtitle="Spatial View" showBack fallbackHref="/" />

      <main className="flex-1 flex flex-col relative w-full pt-16 pb-24 bg-surface max-w-md mx-auto overflow-hidden">
        {/* Provider-independent Map Container */}
        <div className="relative w-full h-[calc(100vh-10rem)] bg-surface-variant overflow-hidden flex flex-col justify-between p-4">
          {/* Spatial Grid Background */}
          <div className="absolute inset-0 w-full h-full bg-surface-container opacity-90 flex flex-col justify-between p-6 pointer-events-none">
            <div className="w-full h-[33.33%] border-b border-surface-container-high/40"></div>
            <div className="w-full h-[33.33%] border-b border-surface-container-high/40"></div>
          </div>

          {/* Top Filter Chips */}
          <div className="relative z-20 flex items-center gap-2 overflow-x-auto pb-2">
            <button className="px-3 py-1.5 rounded-full bg-primary text-on-primary text-xs font-semibold shadow-sm shrink-0 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">
                layers
              </span>
              <span>All Neighborhoods</span>
            </button>
            <button className="px-3 py-1.5 rounded-full bg-surface-container-lowest/90 backdrop-blur-md text-on-surface text-xs font-medium shadow-sm shrink-0 border border-surface-container">
              Active ({reports.length})
            </button>
          </div>

          {/* Empty Map State or User Report Pins */}
          {reports.length === 0 ? (
            <div className="relative z-20 flex-1 flex items-center justify-center p-4">
              <div className="bg-surface-container-lowest/95 backdrop-blur-md rounded-2xl p-6 text-center shadow-lg border border-surface-container-high max-w-xs flex flex-col items-center gap-2">
                <span className="material-symbols-outlined text-outline text-[36px]">
                  map
                </span>
                <span className="text-sm font-semibold text-on-surface">
                  No reports to display on map yet
                </span>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Submissions in your area will appear on the spatial map.
                </p>
                <Link
                  href="/report"
                  className="mt-2 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors inline-flex items-center gap-1.5 shadow-sm"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    photo_camera
                  </span>
                  <span>Report an issue</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="relative z-20 flex-1 flex items-center justify-center">
              {reports.map((rep, idx) => (
                <button
                  key={rep.id}
                  onClick={() => setSelectedReport(rep)}
                  style={{
                    top: `${40 + (idx % 3) * 15}%`,
                    left: `${45 + (idx % 2) * 20}%`,
                  }}
                  className={`absolute transform -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group transition-transform active:scale-95 ${
                    selectedReport?.id === rep.id ? "scale-110 z-30" : "z-20"
                  }`}
                >
                  <div
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold shadow-md flex items-center gap-1 ${
                      selectedReport?.id === rep.id
                        ? "bg-primary text-on-primary"
                        : "bg-surface-container-lowest text-on-surface"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      delete_sweep
                    </span>
                    <span>{rep.categoryLabel}</span>
                  </div>
                  <div className="w-3 h-3 rotate-45 bg-primary -mt-1 shadow-sm"></div>
                </button>
              ))}
            </div>
          )}

          {/* Bottom Sheet Card for selected user report */}
          {selectedReport && reports.length > 0 && (
            <div className="relative z-30 w-full bg-surface-container-lowest rounded-2xl p-4 shadow-xl border border-surface-container-high flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col min-w-0">
                  <span className="text-xs text-secondary font-semibold uppercase tracking-wider">
                    Report #{selectedReport.id}
                  </span>
                  <h3 className="text-base font-bold text-on-surface truncate">
                    {selectedReport.categoryLabel}
                  </h3>
                  <span className="text-xs text-on-surface-variant truncate">
                    {selectedReport.gpsAccuracyMeters != null
                      ? `Captured · ±${Math.round(selectedReport.gpsAccuracyMeters)}m`
                      : "Device location recorded"}
                  </span>
                  <span className="font-mono text-[10px] text-on-surface-variant mt-0.5">
                    {formatTimestamp(selectedReport.capturedAt)}
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-surface-container text-primary font-mono text-[10px] font-semibold shrink-0">
                  {selectedReport.status}
                </span>
              </div>

              {hasLocation && (
                <div className="pt-2 border-t border-surface-container flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-on-surface truncate">
                    {formatCoordinates(selectedReport.latitude, selectedReport.longitude)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openExternalMap(selectedReport.latitude, selectedReport.longitude)}
                    className="px-2.5 py-1 rounded-lg bg-surface-container text-primary text-xs font-semibold hover:bg-surface-container-high transition-colors shrink-0 flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      open_in_new
                    </span>
                    <span>View location</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
