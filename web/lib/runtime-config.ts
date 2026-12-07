/**
 * Runtime Configuration Loader for CivicLens Clean
 * Fetches server-provided environment variables from /api/runtime-config
 * once per browser session (with an in-flight promise lock so concurrent callers share one request).
 */

export interface RuntimeConfig {
  fastapiUrl: string;
  googleMapsApiKey: string;
  maxDailyGeocodeCalls: number;
  enableGoogleAuth: boolean;
}

const DEFAULT_RUNTIME_CONFIG: RuntimeConfig = {
  fastapiUrl: "http://localhost:8000",
  googleMapsApiKey: "",
  maxDailyGeocodeCalls: 1500,
  enableGoogleAuth: false,
};

let cachedConfig: RuntimeConfig | null = null;
let inFlightPromise: Promise<RuntimeConfig> | null = null;

function readServerEnvConfig(): RuntimeConfig {
  const fastapiUrl = (process.env.FASTAPI_URL?.trim() || DEFAULT_RUNTIME_CONFIG.fastapiUrl).replace(/\/+$/, "");
  const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY?.trim() || "";
  const rawMax = Number(process.env.MAX_DAILY_GEOCODE_CALLS);
  const maxDailyGeocodeCalls =
    Number.isFinite(rawMax) && rawMax > 0 ? Math.floor(rawMax) : DEFAULT_RUNTIME_CONFIG.maxDailyGeocodeCalls;
  const enableGoogleAuth =
    (process.env.ENABLE_GOOGLE_AUTH?.trim().toLowerCase() || "false") === "true";

  return {
    fastapiUrl,
    googleMapsApiKey,
    maxDailyGeocodeCalls,
    enableGoogleAuth,
  };
}

export async function getRuntimeConfig(): Promise<RuntimeConfig> {
  if (typeof window === "undefined") {
    return readServerEnvConfig();
  }

  if (cachedConfig) {
    return cachedConfig;
  }

  if (inFlightPromise) {
    return inFlightPromise;
  }

  inFlightPromise = (async () => {
    try {
      const res = await fetch("/api/runtime-config", {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`GET /api/runtime-config returned ${res.status}`);
      }
      const data = (await res.json()) as Partial<RuntimeConfig>;
      const resolved: RuntimeConfig = {
        fastapiUrl: (data.fastapiUrl?.trim() || DEFAULT_RUNTIME_CONFIG.fastapiUrl).replace(/\/+$/, ""),
        googleMapsApiKey: data.googleMapsApiKey?.trim() || "",
        maxDailyGeocodeCalls:
          typeof data.maxDailyGeocodeCalls === "number" && data.maxDailyGeocodeCalls > 0
            ? data.maxDailyGeocodeCalls
            : DEFAULT_RUNTIME_CONFIG.maxDailyGeocodeCalls,
        enableGoogleAuth: data.enableGoogleAuth === true,
      };
      cachedConfig = resolved;
      return resolved;
    } catch (err) {
      console.warn("Failed to load /api/runtime-config, using safe defaults:", err);
      return DEFAULT_RUNTIME_CONFIG;
    } finally {
      inFlightPromise = null;
    }
  })();

  return inFlightPromise;
}
