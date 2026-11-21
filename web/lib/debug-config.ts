// CIVICLENS CLEAN — DEBUG & RESEARCH TELEMETRY GATING
export function isDebugModeEnabled(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    const urlParams = new URLSearchParams(window.location.search);
    if (
      urlParams.get("debug") === "true" ||
      urlParams.get("debug") === "1" ||
      urlParams.get("benchmark") === "true"
    ) {
      return true;
    }
    if (localStorage.getItem("civiclens_debug_mode") === "true") {
      return true;
    }
    if (process.env.NEXT_PUBLIC_ENABLE_DEBUG === "true") {
      return true;
    }
  } catch {
    // Fallback safely
  }

  return false;
}

export function setDebugModeEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (enabled) {
      localStorage.setItem("civiclens_debug_mode", "true");
    } else {
      localStorage.removeItem("civiclens_debug_mode");
    }
  } catch {
    // Ignore storage errors
  }
}
