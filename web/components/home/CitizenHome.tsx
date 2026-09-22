"use client";

import React from "react";
import Link from "next/link";
import { Header } from "../navigation/Header";
import { BottomNav } from "../navigation/BottomNav";
import { Report } from "@/types/report";

interface CitizenHomeProps {
  reports: Report[];
}

export function CitizenHome({ reports }: CitizenHomeProps) {
  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Header title="CivicLens" subtitle="Sector 12 live" />

      <main className="flex-1 flex flex-col relative w-full pt-16 pb-24 bg-surface max-w-md mx-auto">
        <div className="flex flex-col w-full px-4 pb-6 gap-4">
          {/* Sector Telemetry & Environmental Health Ribbon */}
          <div className="w-full bg-surface-container-lowest rounded-xl p-3 shadow-sm flex items-center justify-between mt-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-primary shrink-0">
                <span className="material-symbols-outlined text-[18px]">
                  location_on
                </span>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm text-on-surface font-semibold truncate">
                  Sector 12 Overview
                </span>
                <span className="font-mono text-[11px] text-on-surface-variant flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                  2 active incidents · 3 awaiting review
                </span>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-primary font-mono text-[10px] font-semibold shrink-0">
              Active area
            </span>
          </div>

          {/* Hero Motivational Statement */}
          <div className="flex flex-col pt-1">
            <h1 className="text-2xl text-on-surface font-bold tracking-tight">
              Help keep your neighbourhood clean.
            </h1>
            <p className="text-sm text-on-surface-variant mt-1 leading-relaxed">
              Turn evidence into cleaner places. Spot waste, snap clear
              evidence, and consolidate reports.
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
                    AI Waste Recognition Active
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

          {/* Community Reassurance Banner */}
          <div className="w-full bg-surface-container-low rounded-xl p-3.5 flex items-start gap-3 shadow-sm border border-surface-container">
            <span className="material-symbols-outlined text-secondary shrink-0 text-[20px] mt-0.5">
              merge_type
            </span>
            <div className="flex flex-col">
              <span className="text-xs text-on-surface font-semibold">
                One physical problem = One incident
              </span>
              <span className="text-[12px] text-on-surface-variant leading-tight mt-0.5">
                Multiple citizen reports group into a single verified incident
                so sanitation teams act on consolidated evidence without
                duplicate confusion.
              </span>
            </div>
          </div>

          {/* Nearby Incidents Header */}
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <span className="text-base text-on-surface font-semibold tracking-tight">
                Nearby Incidents
              </span>
              <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface font-mono text-[11px] font-semibold">
                {reports.length} active
              </span>
            </div>
            <Link
              href="/map"
              className="text-xs text-primary font-medium hover:underline flex items-center gap-0.5"
            >
              View Map{" "}
              <span className="material-symbols-outlined text-[16px]">
                chevron_right
              </span>
            </Link>
          </div>

          {/* Incident Cards */}
          {reports.map((report) => (
            <div
              key={report.id}
              className="w-full bg-surface-container-lowest rounded-2xl shadow-sm overflow-hidden flex flex-col border border-surface-container-high"
            >
              {/* Evidence Photo */}
              <div className="relative w-full h-44 bg-surface-variant overflow-hidden">
                <img
                  src={report.image}
                  alt={report.categoryLabel}
                  className="w-full h-full object-cover"
                />
                {/* Telemetry Overlay */}
                <div className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-inverse-surface/85 backdrop-blur-md text-inverse-on-surface font-mono text-[10px] flex items-center gap-1.5 shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                  <span>
                    {report.latitude.toFixed(4)}° N · ±{report.gpsAccuracy}m ·{" "}
                    {report.capturedAt}
                  </span>
                </div>
                {/* Distance pill top-left */}
                <div className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-surface-container-lowest/90 backdrop-blur-md text-on-surface font-mono text-[11px] font-semibold flex items-center gap-1 shadow-sm">
                  <span className="material-symbols-outlined text-[14px] text-primary">
                    near_me
                  </span>
                  <span>180m away</span>
                </div>
              </div>

              {/* Details */}
              <div className="p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col min-w-0">
                    <h2 className="text-base text-on-surface font-semibold truncate">
                      {report.categoryLabel}
                    </h2>
                    <span className="text-xs text-on-surface-variant">
                      {report.locationName}
                    </span>
                  </div>
                  <div className="px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface-variant font-mono text-[11px] shrink-0 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-tertiary"></span>
                    <span>Awaiting review</span>
                  </div>
                </div>

                {/* Grouped Reports Cluster Badge */}
                <div className="w-full bg-surface-container-low rounded-lg p-2 px-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-secondary text-[18px]">
                      verified
                    </span>
                    <span className="text-xs text-on-surface-variant">
                      {report.groupedCount || 1} citizen report
                      {(report.groupedCount || 1) > 1 ? "s" : ""} grouped into 1
                      incident
                    </span>
                  </div>
                </div>

                {/* Footer action buttons */}
                <div className="flex items-center gap-2 pt-1">
                  <Link
                    href="/report"
                    className="flex-1 py-2 px-3 rounded-xl bg-surface-container text-on-surface text-xs font-medium hover:bg-surface-container-high transition-colors flex items-center justify-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      add_a_photo
                    </span>
                    <span>Add Evidence</span>
                  </Link>
                  <button
                    aria-label="Share incident"
                    className="w-9 h-9 rounded-xl bg-surface-container-low text-on-surface-variant flex items-center justify-center hover:text-on-surface transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      share
                    </span>
                  </button>
                </div>
              </div>
            </div>
          ))}

          {/* Recently Verified Note */}
          <div className="w-full bg-surface-container rounded-2xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-surface-container-lowest text-primary flex items-center justify-center shrink-0 shadow-sm">
                <span className="material-symbols-outlined text-[20px]">
                  verified
                </span>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs text-on-surface font-semibold truncate">
                  Recently verified in Sector 12
                </span>
                <span className="text-[11px] text-on-surface-variant truncate">
                  14 incidents verified clean after resolution this month
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
