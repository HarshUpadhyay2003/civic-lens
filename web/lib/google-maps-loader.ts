/**
 * Google Maps JavaScript API Loader & Coordinate Validation
 * CivicLens Clean — No external library dependencies.
 */

import { getRuntimeConfig } from "./runtime-config";

export type GoogleMapsLoadStatus =
  | "READY"
  | "MISSING_KEY"
  | "AUTH_FAILURE"
  | "LOAD_ERROR";

const SCRIPT_ID = "civiclens-google-maps-sdk";
let inFlightPromise: Promise<GoogleMapsLoadStatus> | null = null;
const authFailureListeners = new Set<() => void>();

/**
 * Subscribes to Google Maps authentication failure events (e.g. invalid key or billing error).
 */
export function onGoogleMapsAuthFailure(listener: () => void): () => void {
  authFailureListeners.add(listener);
  return () => {
    authFailureListeners.delete(listener);
  };
}

/**
 * Validates that latitude is within [-90, 90] and longitude is within [-180, 180].
 * Rejects non-numbers, NaN, out-of-range values, and (0, 0) Null Island placeholder.
 */
export function isValidCoordinate(
  lat: number | null | undefined,
  lng: number | null | undefined
): lat is number {
  if (typeof lat !== "number" || typeof lng !== "number") return false;
  if (isNaN(lat) || isNaN(lng)) return false;
  if (lat < -90 || lat > 90) return false;
  if (lng < -180 || lng > 180) return false;
  if (lat === 0 && lng === 0) return false; // Null Island uncalibrated fallback
  return true;
}

/**
 * Loads Google Maps JavaScript API singleton.
 * Prevents duplicate script elements in development Strict Mode and React re-renders.
 */
export async function loadGoogleMapsScript(providedApiKey?: string): Promise<GoogleMapsLoadStatus> {
  if (typeof window === "undefined") {
    return "LOAD_ERROR";
  }

  // Already loaded in window
  if (window.google?.maps?.Map) {
    return "READY";
  }

  if (inFlightPromise) {
    return inFlightPromise;
  }

  inFlightPromise = (async () => {
    const apiKey = (
      providedApiKey !== undefined ? providedApiKey : (await getRuntimeConfig()).googleMapsApiKey
    ).trim();

    // Validate presence of API key (Demo or production key)
    if (
      !apiKey ||
      apiKey === "YOUR_GOOGLE_MAPS_DEMO_KEY" ||
      apiKey === "YOUR_GOOGLE_MAPS_API_KEY" ||
      apiKey === "YOUR_GOOGLE_MAPS_KEY_HERE"
    ) {
      inFlightPromise = null;
      return "MISSING_KEY";
    }

    return new Promise<GoogleMapsLoadStatus>((resolve) => {
    let isSettled = false;
    let cancelTimeout = () => {};
    const safeResolve = (val: GoogleMapsLoadStatus) => {
      if (isSettled) return;
      isSettled = true;
      cancelTimeout();
      resolve(val);
    };

    // Intercept Google Maps Auth Failure (e.g. demo key domain restriction, quota limit)
    window.gm_authFailure = () => {
      console.warn(
        "[Google Maps] Authentication failure received from Maps API. Switching to fallback view."
      );
      authFailureListeners.forEach((fn) => fn());
      safeResolve("AUTH_FAILURE");
    };

    // Check if script tag already exists in DOM
    const existingScript = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (existingScript) {
      if (window.google?.maps?.Map) {
        safeResolve("READY");
        return;
      }
      existingScript.addEventListener("load", () => safeResolve("READY"), { once: true });
      existingScript.addEventListener("error", () => safeResolve("LOAD_ERROR"), { once: true });
      return;
    }

    const callbackName = `__civiclensGoogleMapsInit_${Date.now()}`;
    (window as unknown as Record<string, () => void>)[callbackName] = () => {
      delete (window as unknown as Record<string, () => void>)[callbackName];
      safeResolve("READY");
    };

    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.type = "text/javascript";
    script.async = true;
    script.defer = true;
    // Load Core Maps JavaScript API with marker library for AdvancedMarkerElement support
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey
    )}&libraries=marker&callback=${callbackName}&loading=async`;

    script.onerror = () => {
      console.warn("[Google Maps] Network error while loading Google Maps SDK script.");
      safeResolve("LOAD_ERROR");
    };

    // Safety timeout: 12 seconds
    const timer = setTimeout(() => {
      if (!window.google?.maps?.Map) {
        console.warn("[Google Maps] Script load timed out.");
        safeResolve("LOAD_ERROR");
      }
    }, 12000);
    cancelTimeout = () => clearTimeout(timer);

    document.head.appendChild(script);
    });
  })();

  return inFlightPromise;
}
