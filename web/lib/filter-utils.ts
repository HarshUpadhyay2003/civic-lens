/**
 * Shared community filters interface for CivicLens Clean Community Reports and Map.
 *
 * Initial defaults (unfiltered so Community badge & visible list match):
 * - Radius: all
 * - Period: all history
 * - Page size: 50
 * - Sorting: newest first
 * - Category: all
 * - Status: all
 */

import { ReportCategory } from "@/types/report";
import { StandardReportStatus } from "./status-utils";
import { calculateHaversineDistanceMeters } from "./map-utils";
import { Report } from "@/types/report";

export type FilterRadius = 1 | 2 | 5 | 10 | "all";
export type FilterPeriod = 7 | 30 | 90 | "all";
export type FilterSort = "nearest" | "newest" | "oldest";

export interface CommunityFilterState {
  radiusKm: FilterRadius;
  periodDays: FilterPeriod;
  category: ReportCategory | "all";
  status: StandardReportStatus | "all";
  sortBy: FilterSort;
  pageSize: number;
  searchQuery?: string;
}

export const DEFAULT_COMMUNITY_FILTERS: CommunityFilterState = {
  radiusKm: "all",
  periodDays: "all",
  category: "all",
  status: "all",
  sortBy: "newest",
  pageSize: 50,
};

const FILTER_STORAGE_KEY = "civiclens_community_filters_v1";

/**
 * Loads preserved filters from localStorage across Map and Reports navigation.
 */
export function getSavedCommunityFilters(): CommunityFilterState {
  if (typeof window === "undefined") return DEFAULT_COMMUNITY_FILTERS;
  try {
    const raw = localStorage.getItem(FILTER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_COMMUNITY_FILTERS,
        ...parsed,
      };
    }
  } catch {
    // Ignore error
  }
  return DEFAULT_COMMUNITY_FILTERS;
}

/**
 * Saves filter state to localStorage.
 */
export function saveCommunityFilters(filters: CommunityFilterState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(filters));
  } catch {
    // Ignore error
  }
}

/**
 * Client-side filter helper that applies community filters to loaded reports.
 * Used transparently while server-side query parameters are pending backend implementation.
 */
export function applyCommunityFilters(
  reports: Report[],
  filters: CommunityFilterState,
  userLocation?: { latitude: number | null; longitude: number | null } | null
): { filteredReports: Report[]; totalMatched: number; activeFilterCount: number } {
  const now = Date.now();
  let count = 0;
  if (filters.radiusKm !== DEFAULT_COMMUNITY_FILTERS.radiusKm) count++;
  if (filters.periodDays !== DEFAULT_COMMUNITY_FILTERS.periodDays) count++;
  if (filters.category !== "all") count++;
  if (filters.status !== "all") count++;
  if (filters.sortBy !== DEFAULT_COMMUNITY_FILTERS.sortBy) count++;

  const filtered = reports.filter((report) => {
    // 1. Category filter (match slug or label consistently)
    if (filters.category !== "all") {
      const target = filters.category.toLowerCase();
      const catSlug = (report.category || "").toLowerCase();
      const catLabel = (report.categoryLabel || "").toLowerCase();
      if (catSlug !== target && catLabel !== target) {
        return false;
      }
    }

    // 2. Status filter
    if (filters.status !== "all") {
      const repStatus = (report.status || "REPORTED").toUpperCase().trim();
      if (filters.status === "RESOLVED" && repStatus !== "RESOLVED" && repStatus !== "VERIFIED") {
        return false;
      }
      if (filters.status === "IN_PROGRESS" && repStatus !== "IN_PROGRESS" && repStatus !== "ASSIGNED") {
        return false;
      }
      if (filters.status === "UNDER_REVIEW" && repStatus !== "UNDER_REVIEW" && repStatus !== "VALIDATED" && repStatus !== "NEW") {
        return false;
      }
      if (filters.status === "REPORTED" && repStatus !== "REPORTED") {
        return false;
      }
    }

    // 3. Period filter
    if (filters.periodDays !== "all") {
      const capturedTime = new Date(report.capturedAt || report.submittedAt).getTime();
      if (!isNaN(capturedTime)) {
        const diffDays = (now - capturedTime) / (1000 * 60 * 60 * 24);
        if (diffDays > filters.periodDays) {
          return false;
        }
      }
    }

    // 4. Radius filter (if user location is available and report has coordinates)
    if (
      filters.radiusKm !== "all" &&
      userLocation?.latitude != null &&
      userLocation?.longitude != null &&
      report.latitude != null &&
      report.longitude != null
    ) {
      const distMeters = calculateHaversineDistanceMeters(
        userLocation.latitude,
        userLocation.longitude,
        report.latitude,
        report.longitude
      );
      if (distMeters > filters.radiusKm * 1000) {
        return false;
      }
    }

    // 5. Search query filter (matches referenceCode CLN-XXXXXX, report ID, category, or nearbyArea)
    if (filters.searchQuery && filters.searchQuery.trim()) {
      const q = filters.searchQuery.trim().toLowerCase();
      const idMatch = report.id.toLowerCase().includes(q);
      const refMatch = report.referenceCode ? report.referenceCode.toLowerCase().includes(q) : false;
      const catMatch =
        (report.categoryLabel && report.categoryLabel.toLowerCase().includes(q)) ||
        (report.category && report.category.toLowerCase().includes(q));
      const areaMatch =
        (report.nearbyArea && report.nearbyArea.toLowerCase().includes(q)) ||
        (report.generalizedLocationLabel && report.generalizedLocationLabel.toLowerCase().includes(q));

      if (!idMatch && !refMatch && !catMatch && !areaMatch) {
        return false;
      }
    }

    return true;
  });

  // Sorting
  const sorted = [...filtered].sort((a, b) => {
    if (filters.sortBy === "nearest" && userLocation?.latitude != null && userLocation?.longitude != null) {
      const distA =
        a.latitude != null && a.longitude != null
          ? calculateHaversineDistanceMeters(userLocation.latitude, userLocation.longitude, a.latitude, a.longitude)
          : Infinity;
      const distB =
        b.latitude != null && b.longitude != null
          ? calculateHaversineDistanceMeters(userLocation.latitude, userLocation.longitude, b.latitude, b.longitude)
          : Infinity;
      return distA - distB;
    }
    if (filters.sortBy === "oldest") {
      return new Date(a.capturedAt || a.submittedAt).getTime() - new Date(b.capturedAt || b.submittedAt).getTime();
    }
    // Default: newest
    return new Date(b.capturedAt || b.submittedAt).getTime() - new Date(a.capturedAt || a.submittedAt).getTime();
  });

  return {
    filteredReports: sorted,
    totalMatched: sorted.length,
    activeFilterCount: count,
  };
}
