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

