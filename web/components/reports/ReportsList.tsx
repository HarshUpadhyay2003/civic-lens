"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { Header } from "../navigation/Header";
import { BottomNav } from "../navigation/BottomNav";
import { Report } from "@/types/report";
import { formatDateAndTime, getReportDisplayId, getReportLocationLabel } from "@/lib/format-utils";
import { isTestReport } from "@/lib/gps-test-store";
import { isMyReport } from "@/lib/user-store";
import { getStatusConfig } from "@/lib/status-utils";
import {
  CommunityFilterState,
  DEFAULT_COMMUNITY_FILTERS,
  getSavedCommunityFilters,
  saveCommunityFilters,
  applyCommunityFilters,
} from "@/lib/filter-utils";
import { FilterDrawer } from "./FilterDrawer";

export type PageStatus = "loading" | "success" | "empty" | "error";

interface ReportsListProps {
  reports: Report[];
  status?: PageStatus;
  errorMessage?: string | null;
  onRetry?: () => void;
  userCoords?: { latitude: number | null; longitude: number | null } | null;
}

export function ReportsList({
  reports,
  status = "success",
  errorMessage,
  onRetry,
  userCoords,
}: ReportsListProps) {
  // Tab state: "my" (My Reports) vs "community" (Community Reports)
  const [activeTab, setActiveTab] = useState<"my" | "community">("my");

  // Community filters state
  const [filters, setFilters] = useState<CommunityFilterState>(getSavedCommunityFilters);
  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(false);

  // Pagination for Community Reports (Initial 50, load more)
  const [visibleCount, setVisibleCount] = useState<number>(50);

  // Filter handlers
  const handleApplyFilters = (newFilters: CommunityFilterState) => {
    setFilters(newFilters);
    saveCommunityFilters(newFilters);
    setVisibleCount(50); // reset pagination when filters change
  };

  // Segregate My Reports using client pseudonymous ownership tracking
  const myReports = useMemo(() => {
    return reports.filter((r) => isMyReport(r.id));
  }, [reports]);

  // Apply community filtering to all reports
  const { filteredReports: communityFiltered, activeFilterCount } = useMemo(() => {
    return applyCommunityFilters(reports, filters, userCoords);
  }, [reports, filters, userCoords]);

  // Paginated community subset
  const paginatedCommunityReports = useMemo(() => {
    return communityFiltered.slice(0, visibleCount);
  }, [communityFiltered, visibleCount]);

  const hasMore = visibleCount < communityFiltered.length;

  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Header title="Reports" subtitle="CivicLens Clean" showBack fallbackHref="/" />

      <main className="flex-1 flex flex-col relative w-full pt-16 pb-24 bg-surface max-w-md mx-auto">
        <div className="flex flex-col w-full px-4 pt-3 pb-6 gap-4">
          {/* View Mode Segmented Controls */}
          <div className="w-full bg-surface-container-low p-1 rounded-2xl flex items-center border border-surface-container">
            <button
              type="button"
              onClick={() => setActiveTab("my")}
              className={`flex-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                activeTab === "my"
                  ? "bg-surface-container-lowest text-primary shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                person
              </span>
              <span>My Reports</span>
              <span className="ml-1 px-1.5 py-0.2 rounded-full bg-surface-container text-[10px] font-mono">
                {myReports.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("community")}
              className={`flex-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                activeTab === "community"
                  ? "bg-surface-container-lowest text-primary shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                groups
              </span>
              <span>Community</span>
              <span className="ml-1 px-1.5 py-0.2 rounded-full bg-surface-container text-[10px] font-mono">
                {communityFiltered.length}
              </span>
            </button>
          </div>

          {/* Tab Subtitle & Action Bar */}
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <h1 className="text-xl text-on-surface font-bold tracking-tight">
                {activeTab === "my" ? "My Submissions" : "Community Reports"}
              </h1>
              <span className="text-xs text-on-surface-variant">
                {activeTab === "my"
                  ? "Reports submitted from this device"
                  : activeFilterCount > 0
                    ? `Showing ${communityFiltered.length} of ${reports.length} community reports`
                    : `Sanitation observations across your area (${reports.length})`}
              </span>
            </div>

            {activeTab === "community" && (
              <button
                type="button"
                onClick={() => setIsFilterOpen(true)}
                className={`h-9 px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all ${
                  activeFilterCount > 0
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container-lowest text-on-surface border border-surface-container hover:bg-surface-container"
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  filter_list
                </span>
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="w-4 h-4 rounded-full bg-surface-container-lowest text-primary text-[10px] font-bold flex items-center justify-center">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* ACTIVE FILTER SUMMARY CHIPS (COMMUNITY TAB) */}
          {activeTab === "community" && activeFilterCount > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap -mt-1">
              {filters.radiusKm !== "all" && (
                <span className="px-2 py-0.5 rounded-full bg-surface-container text-[11px] font-medium text-on-surface flex items-center gap-1">
                  <span>Radius: {filters.radiusKm}km</span>
                </span>
              )}
              {filters.periodDays !== "all" && (
                <span className="px-2 py-0.5 rounded-full bg-surface-container text-[11px] font-medium text-on-surface flex items-center gap-1">
                  <span>Period: {filters.periodDays}d</span>
                </span>
              )}
              {filters.status !== "all" && (
                <span className="px-2 py-0.5 rounded-full bg-surface-container text-[11px] font-medium text-on-surface flex items-center gap-1">
                  <span>Status: {getStatusConfig(filters.status).label}</span>
                </span>
              )}
              {filters.category !== "all" && (
                <span className="px-2 py-0.5 rounded-full bg-surface-container text-[11px] font-medium text-on-surface flex items-center gap-1">
                  <span>Cat: {filters.category}</span>
                </span>
              )}
              {filters.sortBy !== DEFAULT_COMMUNITY_FILTERS.sortBy && (
                <span className="px-2 py-0.5 rounded-full bg-surface-container text-[11px] font-medium text-on-surface flex items-center gap-1 capitalize">
                  <span>Sort: {filters.sortBy}</span>
                </span>
              )}
              <button
                onClick={() => handleApplyFilters(DEFAULT_COMMUNITY_FILTERS)}
                className="text-[11px] text-primary font-semibold hover:underline ml-1"
              >
                Clear
              </button>
            </div>
          )}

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

          {/* MY REPORTS TAB: EMPTY STATE */}
          {status === "success" && activeTab === "my" && myReports.length === 0 && (
            <div className="w-full bg-surface-container-lowest rounded-2xl p-8 text-center flex flex-col items-center gap-3 border border-surface-container">
              <span className="material-symbols-outlined text-outline text-[32px]">
                assignment_turned_in
              </span>
              <span className="text-sm font-semibold text-on-surface">
                No personal reports submitted yet
              </span>
              <p className="text-xs text-on-surface-variant max-w-xs leading-relaxed">
                You haven&apos;t submitted any cleanliness reports from this device yet. 
                Reports you create will appear here with verification status.
              </p>
              <div className="p-3 rounded-xl bg-surface-container-low text-[11px] text-on-surface-variant border border-surface-container max-w-xs mt-1">
                <strong>Privacy Note:</strong> In V0.3, accounts are not yet required. Your submissions are tracked locally on your device.
              </div>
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

          {/* COMMUNITY REPORTS TAB: EMPTY STATE */}
          {status === "success" && activeTab === "community" && communityFiltered.length === 0 && (
            <div className="w-full bg-surface-container-lowest rounded-2xl p-8 text-center flex flex-col items-center gap-3 border border-surface-container">
              <span className="material-symbols-outlined text-outline text-[32px]">
                filter_alt_off
              </span>
              <span className="text-sm font-semibold text-on-surface">
                No community reports match filters
              </span>
              <p className="text-xs text-on-surface-variant max-w-xs leading-relaxed">
                Try expanding your search radius, selecting a longer time period, or clearing your filters.
              </p>
              <button
                onClick={() => handleApplyFilters(DEFAULT_COMMUNITY_FILTERS)}
                className="mt-2 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold shadow-sm hover:bg-primary-container"
              >
                Reset filters
              </button>
            </div>
          )}

          {/* MY REPORTS LIST */}
          {status === "success" && activeTab === "my" && myReports.length > 0 && (
            <div className="flex flex-col gap-3">
              {myReports.map((report) => {
                const { dateStr, timeStr } = formatDateAndTime(report.capturedAt);
                const statusCfg = getStatusConfig(report.status);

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
                              ? `Location verified (±${Math.round(report.gpsAccuracyMeters)}m)`
                              : "Location recorded"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isTestReport(report) && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold tracking-wider uppercase bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                              TEST
                            </span>
                          )}
                          <div className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold flex items-center gap-1 ${statusCfg.badgeClass}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dotColor}`}></span>
                            <span>{statusCfg.label}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-on-surface-variant pt-1 border-t border-surface-container">
                        <span className="font-mono text-[10px]">
                          ID: {getReportDisplayId(report)}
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

          {/* COMMUNITY REPORTS LIST */}
          {status === "success" && activeTab === "community" && communityFiltered.length > 0 && (
            <div className="flex flex-col gap-3">
              {paginatedCommunityReports.map((report) => {
                const { dateStr, timeStr } = formatDateAndTime(report.capturedAt);
                const statusCfg = getStatusConfig(report.status);
                const locationLabel = getReportLocationLabel(report);
                const displayId = getReportDisplayId(report);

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
                            {locationLabel}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold flex items-center gap-1 ${statusCfg.badgeClass}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dotColor}`}></span>
                            <span>{statusCfg.label}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-on-surface-variant pt-1 border-t border-surface-container">
                        <span className="font-mono text-[10px]">
                          Report #{displayId}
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

              {/* Load More Pagination */}
              {hasMore && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 50)}
                  className="w-full h-11 rounded-xl bg-surface-container text-primary text-xs font-semibold hover:bg-surface-container-high transition-colors flex items-center justify-center gap-1.5 shadow-sm mt-1"
                >
                  <span className="material-symbols-outlined text-[18px]">expand_more</span>
                  <span>Load more ({communityFiltered.length - visibleCount} remaining)</span>
                </button>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Community Filter Drawer Component */}
      <FilterDrawer
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        filters={filters}
        onApply={handleApplyFilters}
        totalMatched={communityFiltered.length}
        reports={reports}
        userCoords={userCoords}
      />

      <BottomNav />
    </div>
  );
}
