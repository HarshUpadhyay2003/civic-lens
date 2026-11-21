"use client";

import React from "react";
import Link from "next/link";
import { Header } from "../navigation/Header";
import { BottomNav } from "../navigation/BottomNav";
import { Report } from "@/types/report";
import { calculateHaversineDistanceMeters } from "@/lib/map-utils";

export type HomeStatus = "loading" | "success" | "empty" | "error";

interface CitizenHomeProps {
  reports: Report[];
  status?: HomeStatus;
  errorMessage?: string | null;
  onRetry?: () => void;
  userCoords?: { latitude: number | null; longitude: number | null } | null;
}

export function CitizenHome({
  reports,
  status = "success",
  errorMessage,
  onRetry,
  userCoords,
}: CitizenHomeProps) {
  // Compute actual counters from real report data
  const totalReportsCount = reports.length;
  
  // Active reports: non-resolved reports (REPORTED, UNDER_REVIEW, IN_PROGRESS)
  const activeReportsCount = reports.filter((r) => {
    const s = (r.status || "REPORTED").toUpperCase().trim();
    return s !== "RESOLVED" && s !== "VERIFIED";
  }).length;

  // Nearby reports: within 2km if device location available, or reports with valid coordinates
  const nearbyReportsCount = userCoords?.latitude != null && userCoords?.longitude != null
    ? reports.filter((r) => {
        if (r.latitude == null || r.longitude == null) return false;
        const dist = calculateHaversineDistanceMeters(
          userCoords.latitude!,
          userCoords.longitude!,
          r.latitude,
          r.longitude
        );
        return dist <= 2000;
      }).length
    : null;
  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Header title="CivicLens" subtitle="Cleanliness Intelligence" />

      <main className="flex-1 flex flex-col relative w-full pt-16 pb-24 bg-surface max-w-md mx-auto">
        <div className="flex flex-col w-full px-4 pb-6 gap-4">
          {/* Environmental Health Ribbon */}
          <div className="w-full bg-surface-container-lowest rounded-xl p-3 shadow-sm flex items-center justify-between mt-2 border border-surface-container-high">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-primary shrink-0">
                <span className="material-symbols-outlined text-[18px]">
                  location_on
                </span>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm text-on-surface font-semibold truncate">
                  Neighborhood Cleanliness Intelligence
                </span>
                <span className="font-mono text-[11px] text-on-surface-variant flex items-center gap-1">
                  {status === "loading" ? (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping"></span>
                      <span>Checking active reports…</span>
                    </>
                  ) : status === "error" ? (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-error"></span>
                      <span className="text-error font-medium">Unable to load reports</span>
                      {onRetry && (
                        <button
                          onClick={onRetry}
                          className="text-[10px] text-primary underline font-semibold ml-1 hover:opacity-80"
                        >
                          Retry
                        </button>
                      )}
                    </>
                  ) : reports.length > 0 ? (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                      <span>{`${activeReportsCount} active issue${activeReportsCount === 1 ? "" : "s"} across ${totalReportsCount} total report${totalReportsCount === 1 ? "" : "s"}`}</span>
                    </>
                  ) : (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-outline"></span>
                      <span>No active reports submitted yet</span>
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Hero Statement */}
          <div className="flex flex-col pt-1">
            <h1 className="text-2xl text-on-surface font-bold tracking-tight">
              Help keep your neighbourhood clean.
            </h1>
            <p className="text-sm text-on-surface-variant mt-1 leading-relaxed">
              Turn evidence into cleaner places. Spot waste, snap clear
              evidence, and submit reports for sanitation action.
            </p>
          </div>

          {/* Dominant Interactive Report Action Card */}
          <Link href="/report">
            <div className="relative w-full rounded-2xl bg-primary text-on-primary p-5 shadow-md overflow-hidden active:scale-[0.99] transition-transform duration-150 cursor-pointer border border-primary-container">
              {/* Background ambient accents */}
              <div className="absolute -right-8 -top-8 w-36 h-36 bg-surface-container-high rounded-full opacity-30 blur-2xl pointer-events-none"></div>

              <div className="relative z-10 flex flex-col gap-4">
                <div className="flex items-start justify-between">
                  <div className="w-12 h-12 rounded-xl bg-surface-container-lowest text-primary flex items-center justify-center shadow-sm">
                    <span className="material-symbols-outlined text-[28px]">
                      photo_camera
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-container text-on-primary-container text-[11px] font-medium border border-primary-fixed/20">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary-fixed animate-ping"></span>
                    <span>Field Ready</span>
                  </div>
                </div>

                <div className="flex flex-col">
                  <span className="text-xl text-on-primary font-bold tracking-tight">
                    Report an issue
                  </span>
                  <span className="text-xs text-on-primary-container mt-0.5">
                    Takes less than a minute · Geotagged automatically
                  </span>
                </div>

                <div className="w-full flex items-center justify-between pt-1 border-t border-on-primary/10">
                  <span className="font-mono text-[11px] text-primary-fixed uppercase tracking-wider font-semibold">
                    Camera Evidence Capture
                  </span>
                  <div className="w-8 h-8 rounded-full bg-surface-container-lowest/20 flex items-center justify-center text-on-primary">
                    <span className="material-symbols-outlined text-[20px]">
                      arrow_forward
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </Link>

          {/* Community Reassurance Note */}
          <div className="w-full bg-surface-container-low rounded-xl p-3 flex items-center gap-2.5 border border-surface-container/70">
            <span className="material-symbols-outlined text-secondary shrink-0 text-[18px]">
              merge_type
            </span>
            <p className="text-[11px] text-on-surface-variant leading-tight">
              Multiple reports can support one physical incident.
            </p>
          </div>

          {/* Error Notice Card if fetching failed */}
          {status === "error" && (
            <div className="w-full bg-error-container text-on-error-container rounded-xl p-3 flex items-center justify-between gap-2 text-xs border border-error/20">
              <div className="flex items-center gap-2 min-w-0">
                <span className="material-symbols-outlined text-error text-[18px] shrink-0">
                  error
                </span>
                <span className="truncate text-[11px]">
                  {errorMessage || "Unable to load reports. Please try again."}
                </span>
              </div>
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="px-2.5 py-1 rounded-lg bg-error text-on-error font-semibold text-[10px] shrink-0 shadow-sm hover:opacity-90"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {/* Compact Action-Centric Activity Summary */}
          <div className="w-full bg-surface-container-lowest rounded-2xl p-4 shadow-sm border border-surface-container-high flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-on-surface">
                Reports summary
              </span>
              {status === "loading" ? (
                <span className="font-mono text-xs font-semibold text-on-surface-variant px-2.5 py-0.5 rounded-full bg-surface-container flex items-center gap-1 animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping"></span>
                  Checking…
                </span>
              ) : status === "error" ? (
                <span className="font-mono text-xs font-semibold text-error px-2.5 py-0.5 rounded-full bg-error-container">
                  Load error
                </span>
              ) : totalReportsCount === 0 ? (
                <span className="font-mono text-xs font-semibold text-on-surface-variant px-2.5 py-0.5 rounded-full bg-surface-container">
                  No reports yet
                </span>
              ) : (
                <span className="font-mono text-xs font-semibold text-primary px-2.5 py-0.5 rounded-full bg-surface-container">
                  {nearbyReportsCount !== null
                    ? `${nearbyReportsCount} nearby (≤2km) · ${totalReportsCount} total`
                    : `${totalReportsCount} total reports`}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-surface-container">
              <Link
                href="/reports"
                className="h-10 px-3 rounded-xl bg-surface-container text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
              >
                <span className="material-symbols-outlined text-[18px]">
                  assignment
                </span>
                <span>View Reports</span>
              </Link>
              <Link
                href="/map"
                className="h-10 px-3 rounded-xl bg-surface-container text-primary text-xs font-semibold hover:bg-surface-container-high transition-colors flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
              >
                <span className="material-symbols-outlined text-[18px]">
                  map
                </span>
                <span>View Map</span>
              </Link>
            </div>
          </div>
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
