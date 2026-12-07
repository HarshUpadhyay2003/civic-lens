/**
 * Provider-agnostic Map & Coordinate Utilities for CivicLens Clean
 */

const EARTH_RADIUS_METERS = 6371000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Calculates great-circle distance between two WGS84 coordinate pairs using Haversine formula.
 * Returns distance in meters.
 */
export function calculateHaversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const radLat1 = toRadians(lat1);
  const radLat2 = toRadians(lat2);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(radLat1) * Math.cos(radLat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c * 100) / 100;
}

export interface GpsAccuracyEvaluation {
  /** Physical distance error between reported coordinates and independent ground truth (meters) */
  measuredErrorMeters: number;
  /** Browser/OS estimated horizontal accuracy radius (meters) */
  deviceReportedAccuracyMeters: number | null;
  /** True if physical measured error falls within the device-reported confidence circle */
  isWithinReportedConfidenceRadius: boolean | null;
  /** Explanatory assessment documenting distinction between reported confidence and measured error */
  evaluationNotes: string;
}

/**
 * Evaluates GPS coordinate accuracy against an independently established ground-truth reference coordinate.
 * Separates device-reported horizontal accuracy (OS confidence estimate) from measured physical error.
 */
export function evaluateGpsAccuracyAgainstReference(params: {
  reportedLatitude: number;
  reportedLongitude: number;
  deviceReportedAccuracyMeters?: number | null;
  referenceLatitude: number;
  referenceLongitude: number;
}): GpsAccuracyEvaluation {
  const measuredErrorMeters = calculateHaversineDistanceMeters(
    params.reportedLatitude,
    params.reportedLongitude,
    params.referenceLatitude,
    params.referenceLongitude
  );

  const reportedAcc = params.deviceReportedAccuracyMeters ?? null;
  const isWithin = reportedAcc != null ? measuredErrorMeters <= reportedAcc : null;

  let evaluationNotes: string;
  if (reportedAcc == null) {
    evaluationNotes = `Measured ground-truth error is ${measuredErrorMeters}m (no device-reported confidence radius available).`;
  } else if (isWithin) {
    evaluationNotes = `Measured error (${measuredErrorMeters}m) is within the device-reported confidence radius (${reportedAcc}m).`;
  } else {
    evaluationNotes = `Measured error (${measuredErrorMeters}m) exceeds device-reported confidence radius (${reportedAcc}m) by ${(measuredErrorMeters - reportedAcc).toFixed(1)}m.`;
  }

  return {
    measuredErrorMeters,
    deviceReportedAccuracyMeters: reportedAcc,
    isWithinReportedConfidenceRadius: isWithin,
    evaluationNotes,
  };
}

/**
 * Formats coordinates into standard geographical representation (e.g., 28.613900° N, 77.209000° E)
 */
export function formatCoordinates(lat: number | null | undefined, lng: number | null | undefined): string {
  if (lat == null || lng == null) return "Location pending";
  const latDir = lat >= 0 ? "N" : "S";
  const lngDir = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(6)}° ${latDir}, ${Math.abs(lng).toFixed(6)}° ${lngDir}`;
}

/**
 * Opens an external provider-agnostic map view for the given coordinates.
 * Defaults to OpenStreetMap view in a new window.
 */
export function openExternalMap(lat: number | null | undefined, lng: number | null | undefined) {
  if (lat == null || lng == null || typeof window === "undefined") return;
  const url = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}&zoom=17`;
  window.open(url, "_blank", "noopener,noreferrer");
}

/**
 * Resolves a human-readable nearby place/locality label using Google Maps Geocoder if loaded,
 * prioritizing sublocality, neighborhood, or landmark without street door numbers.
 * Falls back to "Verified Neighborhood Area" (never numeric coordinates).
 */
export async function resolveGeneralizedLocationLabel(
  lat: number | null | undefined,
  lng: number | null | undefined
): Promise<string> {
  if (lat == null || lng == null) return "Verified Neighborhood Area";
  if (typeof window === "undefined") return "Verified Neighborhood Area";

  const gMaps = (window as unknown as { google?: { maps?: { Geocoder?: new () => any } } }).google?.maps;
  if (!gMaps?.Geocoder) {
    return "Verified Neighborhood Area";
  }

  try {
    const geocoder = new gMaps.Geocoder();
    const response = await geocoder.geocode({ location: { lat, lng } });
    if (response?.results && response.results.length > 0) {
      // Find component with sublocality, neighborhood, or locality
      for (const res of response.results) {
        const types: string[] = res.types || [];
        if (
          types.includes("sublocality") ||
          types.includes("sublocality_level_1") ||
          types.includes("neighborhood") ||
          types.includes("point_of_interest")
        ) {
          // Strip street numbers like "123, " from beginning of formatted address
          const cleaned = (res.formatted_address || "").replace(/^\d+,\s*/, "").replace(/^[^,]+,\s*(?=.*,)/, "");
          return cleaned.startsWith("Near ") ? cleaned : `Near ${cleaned}`;
        }
      }
      const first = response.results[0];
      const components: Array<{ types: string[]; long_name: string }> = first.address_components || [];
      const sublocality = components.find((c) =>
        c.types.includes("sublocality") || c.types.includes("sublocality_level_1") || c.types.includes("neighborhood")
      );
      const locality = components.find((c) => c.types.includes("locality"));
      if (sublocality && locality && sublocality.long_name !== locality.long_name) {
        return `Near ${sublocality.long_name}, ${locality.long_name}`;
      }
      if (sublocality) return `Near ${sublocality.long_name}`;
      if (locality) return `${locality.long_name} Local Area`;
      return "Verified Neighborhood Area";
    }
  } catch {
    // If geocoder fails or quota exceeded, cleanly fall back
  }

  return "Verified Neighborhood Area";
}

/**
 * Validates that latitude and longitude form a valid WGS84 coordinate pair.
 */
export function isValidCoordinatePair(lat: unknown, lng: unknown): boolean {
  if (typeof lat !== "number" || typeof lng !== "number") return false;
  if (!isFinite(lat) || !isFinite(lng)) return false;
  if (isNaN(lat) || isNaN(lng)) return false;
  if (lat < -90 || lat > 90) return false;
  if (lng < -180 || lng > 180) return false;
  return true;
}

export interface LocationReadinessResult {
  isReady: boolean;
  isAcquiring: boolean;
  reason?: string;
}

/**
 * Evaluates whether evidence location metadata satisfies the location-readiness gate.
 * Prevents submitting reports while GPS is acquiring, unverified, or out of bounds.
 */
export function validateLocationReadiness(
  metadata: {
    latitude?: number | null;
    longitude?: number | null;
    gpsAccuracyMeters?: number | null;
    locationStatus?: string | null;
    positionTimestamp?: string | null;
    capturedAt?: string | null;
  } | null | undefined
): LocationReadinessResult {
  if (!metadata) {
    return { isReady: false, isAcquiring: false, reason: "Evidence metadata missing" };
  }

  if (metadata.locationStatus === "ACQUIRING" || metadata.locationStatus === "IDLE") {
    return { isReady: false, isAcquiring: true, reason: "Getting your location…" };
  }

  if (metadata.locationStatus === "PERMISSION_DENIED") {
    return {
      isReady: false,
      isAcquiring: false,
      reason: "Location permission is required to submit a report. Please enable location access in browser settings.",
    };
  }

  if (metadata.locationStatus === "TIMEOUT") {
    return {
      isReady: false,
      isAcquiring: false,
      reason: "Location request timed out. Move outdoors for a clear sky view and tap Try again.",
    };
  }

  if (metadata.locationStatus === "UNAVAILABLE") {
    return {
      isReady: false,
      isAcquiring: false,
      reason: "Location is unavailable. Ensure device GPS is turned on and tap Try again.",
    };
  }

  if (metadata.latitude == null || metadata.longitude == null) {
    return {
      isReady: false,
      isAcquiring: false,
      reason: "GPS coordinates are mandatory to submit a report.",
    };
  }

  if (!isValidCoordinatePair(metadata.latitude, metadata.longitude)) {
    return { isReady: false, isAcquiring: false, reason: "Coordinates are out of valid range" };
  }

  if (
    metadata.gpsAccuracyMeters != null &&
    (!isFinite(metadata.gpsAccuracyMeters) || metadata.gpsAccuracyMeters < 0 || metadata.gpsAccuracyMeters > 500)
  ) {
    return { isReady: false, isAcquiring: false, reason: "GPS accuracy exceeds usable threshold (>500m)" };
  }

  // Freshness check: fix cannot be > 5 minutes older than photo capture
  if (metadata.positionTimestamp && metadata.capturedAt) {
    const posTime = new Date(metadata.positionTimestamp).getTime();
    const capTime = new Date(metadata.capturedAt).getTime();
    if (!isNaN(posTime) && !isNaN(capTime)) {
      const ageMs = capTime - posTime;
      if (ageMs > 5 * 60 * 1000) {
        return { isReady: false, isAcquiring: false, reason: "Location fix is stale (>5m old)" };
      }
      if (ageMs < -60 * 1000) {
        return { isReady: false, isAcquiring: false, reason: "Invalid future position timestamp" };
      }
    }
  }

  return { isReady: true, isAcquiring: false };
}

