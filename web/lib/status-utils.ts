/**
 * Central frontend status-to-colour mapping and definition for CivicLens Clean V0.3.1.
 * 
 * Standard Four-State Presentation:
 * - Reported: Blue
 * - Under Review: Amber
 * - In Progress: Orange
 * - Resolved: Green
 */

export type StandardReportStatus =
  | "REPORTED"
  | "UNDER_REVIEW"
  | "IN_PROGRESS"
  | "RESOLVED";

export interface StatusConfig {
  key: StandardReportStatus;
  label: string;
  dotColor: string; // Tailwind bg class for small indicator dots
  badgeClass: string; // Tailwind class string for pill badges
  hexColor: string; // Hex color code for Map SVG pins and icons
  description: string;
}

export const STATUS_CONFIG: Record<StandardReportStatus, StatusConfig> = {
  REPORTED: {
    key: "REPORTED",
    label: "Reported",
    dotColor: "bg-blue-500",
    badgeClass: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/25",
    hexColor: "#2563eb", // blue-600
    description: "Citizen observation recorded and received.",
  },
  UNDER_REVIEW: {
    key: "UNDER_REVIEW",
    label: "Under Review",
    dotColor: "bg-amber-500",
    badgeClass: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25",
    hexColor: "#d97706", // amber-600
    description: "Location & evidence being verified by sanitation teams.",
  },
  IN_PROGRESS: {
    key: "IN_PROGRESS",
    label: "In Progress",
    dotColor: "bg-orange-500",
    badgeClass: "bg-orange-500/10 text-orange-700 dark:text-orange-300 border border-orange-500/25",
    hexColor: "#ea580c", // orange-600
    description: "Sanitation crew assigned and cleanup action underway.",
  },
  RESOLVED: {
    key: "RESOLVED",
    label: "Resolved",
    dotColor: "bg-emerald-500",
    badgeClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25",
    hexColor: "#059669", // emerald-600
    description: "Issue resolved with photographic verification.",
  },
};

/**
 * Normalizes any legacy or database status string into the 4 standard presentations
 * without altering database records.
 */
export function normalizeReportStatus(rawStatus?: string | null): StandardReportStatus {
  if (!rawStatus) return "REPORTED";
  const s = rawStatus.toUpperCase().trim();

  if (s === "RESOLVED" || s === "VERIFIED") {
    return "RESOLVED";
  }
  if (s === "IN_PROGRESS" || s === "ASSIGNED" || s === "IN-PROGRESS") {
    return "IN_PROGRESS";
  }
  if (s === "UNDER_REVIEW" || s === "VALIDATED" || s === "REVIEW" || s === "NEW") {
    return "UNDER_REVIEW";
  }
  return "REPORTED";
}

/**
 * Retrieves the display configuration for any status value.
 */
export function getStatusConfig(rawStatus?: string | null): StatusConfig {
  const normalized = normalizeReportStatus(rawStatus);
  return STATUS_CONFIG[normalized];
}
