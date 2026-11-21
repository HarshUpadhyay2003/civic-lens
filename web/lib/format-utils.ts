/**
 * Formats coordinates into an approximate neighborhood representation
 * suitable for public/community display without exposing high-precision tracking (>= 1km / ~0.01 deg).
 */
export function formatApproximateCoordinates(
  lat: number | null | undefined,
  lng: number | null | undefined
): string {
  if (lat == null || lng == null) return "Approx. area pending";
  const latDir = lat >= 0 ? "N" : "S";
  const lngDir = lng >= 0 ? "E" : "W";
  return `~${Math.abs(lat).toFixed(2)}° ${latDir}, ${Math.abs(lng).toFixed(2)}° ${lngDir} (approx.)`;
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
