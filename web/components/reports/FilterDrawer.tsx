"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  CommunityFilterState,
  DEFAULT_COMMUNITY_FILTERS,
  FilterRadius,
  FilterPeriod,
  FilterSort,
  applyCommunityFilters,
} from "@/lib/filter-utils";
import { CATEGORY_OPTIONS } from "@/lib/constants";
import { StandardReportStatus, STATUS_CONFIG } from "@/lib/status-utils";
import { Report, ReportCategory } from "@/types/report";

interface FilterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  filters: CommunityFilterState;
  onApply: (newFilters: CommunityFilterState) => void;
  totalMatched?: number;
  reports?: Report[];
  userCoords?: { latitude: number | null; longitude: number | null } | null;
}

export function FilterDrawer({
  isOpen,
  onClose,
  filters,
  onApply,
  totalMatched,
  reports,
  userCoords,
}: FilterDrawerProps) {
  if (!isOpen) return null;

  return (
    <FilterDrawerContent
      onClose={onClose}
      filters={filters}
      onApply={onApply}
      totalMatched={totalMatched}
      reports={reports}
      userCoords={userCoords}
    />
  );
}

function FilterDrawerContent({
  onClose,
  filters,
  onApply,
  totalMatched,
  reports,
  userCoords,
}: Omit<FilterDrawerProps, "isOpen">) {
  const [draft, setDraft] = useState<CommunityFilterState>(filters);
  const [localCoords, setLocalCoords] = useState<{ latitude: number; longitude: number } | null>(
    userCoords?.latitude != null && userCoords?.longitude != null
      ? { latitude: userCoords.latitude, longitude: userCoords.longitude }
      : null
  );
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const effectiveCoords = useMemo(() => {
    if (userCoords?.latitude != null && userCoords?.longitude != null) {
      return userCoords;
    }
    return localCoords;
  }, [userCoords, localCoords]);

  const requestLocationGracefully = () => {
    if (effectiveCoords?.latitude != null && effectiveCoords?.longitude != null) {
      setLocationNotice(null);
      return;
    }
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setLocationNotice("Location unavailable on this device — showing all matching reports.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocalCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setLocationNotice(null);
      },
      () => {
        setLocationNotice("Location permission not granted — showing all matching reports.");
      },
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 }
    );
  };

  const draftMatchedCount = useMemo(() => {
    if (reports) {
      return applyCommunityFilters(reports, draft, effectiveCoords).totalMatched;
    }
    return totalMatched;
  }, [reports, draft, effectiveCoords, totalMatched]);

  const handleReset = () => {
    setDraft(DEFAULT_COMMUNITY_FILTERS);
    setLocationNotice(null);
  };

  const handleSave = () => {
    onApply(draft);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Filter Reports"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 backdrop-blur-sm animate-fadeIn"
    >
      {/* Click outside to close */}
      <div className="absolute inset-0" onClick={onClose}></div>

      {/* Drawer Body */}
      <div className="relative w-full max-w-md bg-surface rounded-t-3xl shadow-2xl border-t border-surface-container-high flex flex-col max-h-[88dvh] z-10 animate-slideUp">
        {/* Drag handle */}
        <div className="w-12 h-1.5 bg-outline/30 rounded-full mx-auto mt-3 mb-1 shrink-0"></div>

        {/* Header */}
        <div className="px-5 py-3 flex items-center justify-between border-b border-surface-container shrink-0">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[22px]">
              tune
            </span>
            <h2 className="text-base font-bold text-on-surface">Filter Reports</h2>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="text-xs text-primary font-semibold hover:underline"
            >
              Reset all
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close filters"
              className="w-8 h-8 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface flex items-center justify-center transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        </div>

        {/* Scrollable Filter Controls */}
        <div className="p-5 flex flex-col gap-5 overflow-y-auto min-h-0 flex-1">
          {/* Radius Filter */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold text-on-surface uppercase tracking-wider font-mono">
              Distance Radius
            </span>
            <div className="grid grid-cols-5 gap-1.5">
              {([1, 2, 5, 10, "all"] as FilterRadius[]).map((r) => {
                const isSelected = draft.radiusKm === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      if (r !== "all") {
                        requestLocationGracefully();
                      } else {
                        setLocationNotice(null);
                      }
                      setDraft((prev) => ({
                        ...prev,
                        radiusKm: r,
                        sortBy: r !== "all" ? "nearest" : prev.sortBy,
                      }));
                    }}
                    className={`h-9 rounded-xl text-xs font-semibold flex items-center justify-center transition-all ${
                      isSelected
                        ? "bg-primary text-on-primary shadow-sm"
                        : "bg-surface-container-low text-on-surface hover:bg-surface-container border border-surface-container"
                    }`}
                  >
                    {r === "all" ? "All" : `${r} km`}
                  </button>
                );
              })}
            </div>
            {locationNotice && (
              <p className="text-[11px] text-on-surface-variant">{locationNotice}</p>
            )}
          </div>

          {/* Period Filter */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold text-on-surface uppercase tracking-wider font-mono">
              Time Period
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {([7, 30, 90, "all"] as FilterPeriod[]).map((p) => {
                const isSelected = draft.periodDays === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, periodDays: p }))}
                    className={`h-9 rounded-xl text-xs font-semibold flex items-center justify-center transition-all ${
                      isSelected
                        ? "bg-primary text-on-primary shadow-sm"
                        : "bg-surface-container-low text-on-surface hover:bg-surface-container border border-surface-container"
                    }`}
                  >
                    {p === "all" ? "All history" : `${p} days`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Status Filter (4 Standard States) */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold text-on-surface uppercase tracking-wider font-mono">
              Report Status
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, status: "all" }))}
                className={`p-2.5 rounded-xl text-xs font-semibold text-left flex items-center gap-2 transition-all ${
                  draft.status === "all"
                    ? "bg-primary text-on-primary shadow-sm"
                    : "bg-surface-container-low text-on-surface border border-surface-container hover:bg-surface-container"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-outline"></span>
                <span>All Statuses</span>
              </button>

              {(["REPORTED", "UNDER_REVIEW", "IN_PROGRESS", "RESOLVED"] as StandardReportStatus[]).map((st) => {
                const isSelected = draft.status === st;
                const cfg = STATUS_CONFIG[st];
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, status: st }))}
                    className={`p-2.5 rounded-xl text-xs font-semibold text-left flex items-center gap-2 transition-all ${
                      isSelected
                        ? "bg-primary text-on-primary shadow-sm"
                        : "bg-surface-container-low text-on-surface border border-surface-container hover:bg-surface-container"
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${cfg.dotColor}`}></span>
                    <span className="truncate">{cfg.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category Filter */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold text-on-surface uppercase tracking-wider font-mono">
              Cleanliness Category
            </span>
            <div className="grid grid-cols-1 gap-1.5">
              <button
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, category: "all" }))}
                className={`p-2.5 rounded-xl text-xs font-semibold text-left flex items-center justify-between transition-all ${
                  draft.category === "all"
                    ? "bg-primary text-on-primary shadow-sm"
                    : "bg-surface-container-low text-on-surface border border-surface-container hover:bg-surface-container"
                }`}
              >
                <span>All Categories</span>
                {draft.category === "all" && (
                  <span className="material-symbols-outlined text-[16px]">check</span>
                )}
              </button>

              {CATEGORY_OPTIONS.map((cat) => {
                const isSelected = draft.category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, category: cat.id as ReportCategory }))}
                    className={`p-2.5 rounded-xl text-xs font-semibold text-left flex items-center justify-between transition-all ${
                      isSelected
                        ? "bg-primary text-on-primary shadow-sm"
                        : "bg-surface-container-low text-on-surface border border-surface-container hover:bg-surface-container"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="material-symbols-outlined text-[18px] text-primary shrink-0">
                        {cat.icon}
                      </span>
                      <span className="truncate">{cat.title}</span>
                    </div>
                    {isSelected && (
                      <span className="material-symbols-outlined text-[16px]">check</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sort By */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold text-on-surface uppercase tracking-wider font-mono">
              Sorting Order
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(["nearest", "newest", "oldest"] as FilterSort[]).map((sort) => {
                const isSelected = draft.sortBy === sort;
                return (
                  <button
                    key={sort}
                    type="button"
                    onClick={() => {
                      if (sort === "nearest") {
                        requestLocationGracefully();
                      }
                      setDraft((prev) => ({ ...prev, sortBy: sort }));
                    }}
                    className={`h-9 rounded-xl text-xs font-semibold flex items-center justify-center capitalize transition-all ${
                      isSelected
                        ? "bg-primary text-on-primary shadow-sm"
                        : "bg-surface-container-low text-on-surface hover:bg-surface-container border border-surface-container"
                    }`}
                  >
                    {sort}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-surface-container flex items-center gap-3 shrink-0 bg-surface">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-11 rounded-xl bg-surface-container text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 h-11 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors shadow-md flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[18px]">done</span>
            <span>
              {draftMatchedCount !== undefined
                ? `Show ${draftMatchedCount} ${draftMatchedCount === 1 ? "Report" : "Reports"}`
                : "Apply Filters"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
