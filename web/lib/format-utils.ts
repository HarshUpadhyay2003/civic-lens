import { Report } from "@/types/report";

/**
 * Returns the short display reference code (e.g. CLN-XXXXXX) for citizen UI display.
 * Falls back to a short REP-XXXXXX prefix only for legacy local records lacking referenceCode.
 */
export function getReportDisplayId(report?: Partial<Report> | null | string): string {
  if (!report) return "";
  if (typeof report === "string") {
    if (report.startsWith("CLN-")) return report;
    if (report.startsWith("REP-")) {
      const core = report.slice(4).replace(/-/g, "").slice(0, 6).toUpperCase();
      return `REP-${core}`;
    }
    return report.slice(0, 10).toUpperCase();
  }
  if (report.referenceCode && report.referenceCode.trim()) {
    return report.referenceCode.trim();
  }
  if (report.id) {
    if (report.id.startsWith("CLN-")) return report.id;
    if (report.id.startsWith("REP-")) {
      const core = report.id.slice(4).replace(/-/g, "").slice(0, 6).toUpperCase();
      return `REP-${core}`;
    }
    return report.id.slice(0, 10).toUpperCase();
  }
  return "";
}

/**
 * Resolves a human-readable neighborhood/locality label for citizen UI.
 * Never outputs raw numeric coordinates.
 */
export function getReportLocationLabel(report?: Partial<Report> | null): string {
  if (!report) return "Location unavailable";
  if (report.nearbyArea && report.nearbyArea.trim()) return report.nearbyArea.trim();
  if (report.generalizedLocationLabel && report.generalizedLocationLabel.trim()) {
    return report.generalizedLocationLabel.trim();
  }
  if (report.localityName && report.localityName.trim()) return report.localityName.trim();
  if (report.latitude != null && report.longitude != null) {
    return "Verified Neighborhood Area";
  }
  return "Location unavailable";
}

/**
 * Formats coordinates into a privacy-preserving neighborhood representation.
 * Always displays a human-readable locality label, never numeric coordinates.
 */
export function formatApproximateCoordinates(
  lat: number | null | undefined,
  lng: number | null | undefined,
  nearbyArea?: string | null
): string {
  if (nearbyArea && nearbyArea.trim()) return nearbyArea.trim();
  if (lat == null || lng == null) return "Location unavailable";
  return "Verified Neighborhood Area";
}

export function formatTimestamp(isoString: string | null | undefined): string {
  if (!isoString) return "Just now";
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    const day = d.getDate();
    const month = d.toLocaleString("en-US", { month: "short" });
    const year = d.getFullYear();
    const time = d.toLocaleString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
    return `${day} ${month} ${year} · ${time}`;
  } catch {
    return isoString;
  }
}

export function formatDateAndTime(isoString: string | null | undefined): { dateStr: string; timeStr: string } {
  if (!isoString) return { dateStr: "Just now", timeStr: "" };
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return { dateStr: isoString, timeStr: "" };
    const day = d.getDate();
    const month = d.toLocaleString("en-US", { month: "short" });
    const year = d.getFullYear();
    const time = d.toLocaleString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
    return { dateStr: `${day} ${month} ${year}`, timeStr: time };
  } catch {
    return { dateStr: isoString, timeStr: "" };
  }
}

export function formatLocationStatus(
  status: string | undefined,
  accuracy: number | null | undefined,
  options?: {
    isSnapshot?: boolean;
    isRefreshed?: boolean;
  }
): { pillText: string; warningText?: string } {
  if (!status || status === "IDLE" || status === "ACQUIRING") {
    return { pillText: "Getting your location…" };
  }

  if (status === "SUCCESS" || status === "LOW_ACCURACY") {
    const accText = accuracy != null ? `±${Math.round(accuracy)}m` : "Acquired";
    let pillText: string;
    if (options?.isSnapshot) {
      pillText = options.isRefreshed
        ? `Location explicitly refreshed · ${accText}`
        : `Location captured · ${accText}`;
    } else {
      pillText = `GPS location ready · ${accText}`;
    }
    const warningText =
      status === "LOW_ACCURACY"
        ? "Move outdoors for better accuracy"
        : undefined;
    return { pillText, warningText };
  }

  if (status === "PERMISSION_DENIED") {
    return { pillText: "Location permission needed" };
  }

  if (status === "TIMEOUT") {
    return { pillText: "Location timeout" };
  }

  return { pillText: "Location unavailable" };
}
