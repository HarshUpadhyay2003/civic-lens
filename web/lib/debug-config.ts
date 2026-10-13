// STAGE 5 PRODUCTION UX CLEANUP — DEBUG & BENCHMARK GATING
export function isDebugModeEnabled(): boolean {
  if (typeof window === "undefined") {
    return process.env.NODE_ENV === "development";
  }

  try {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("debug") === "true" || urlParams.get("benchmark") === "true") {
      return true;
    }
    if (localStorage.getItem("civiclens_debug_mode") === "true") {
      return true;
    }
  } catch {
    // Fallback
  }

  return false;
}
