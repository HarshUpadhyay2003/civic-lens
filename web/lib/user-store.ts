/**
 * Client-side user report tracking for CivicLens Clean V0.3.1.
 * 
 * In V0.3.1, the database does not have a user/auth table (reports are anonymous/pseudonymous).
 * To provide a realistic, non-misleading "My Reports" view on the device without displaying
 * another user's reports or using the entire DB collection, we track the IDs of reports
 * submitted from this browser instance in localStorage.
 * 
 * If a report was submitted from this device, its ID is recorded here.
 */

const MY_REPORT_IDS_KEY = "civiclens_my_report_ids_v0";

export function getMyReportIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(MY_REPORT_IDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore error
  }
  return [];
}

export function recordMyReportId(reportId: string): void {
  if (!reportId || typeof window === "undefined") return;
  try {
    const ids = getMyReportIds();
    if (!ids.includes(reportId)) {
      ids.unshift(reportId);
      localStorage.setItem(MY_REPORT_IDS_KEY, JSON.stringify(ids));
    }
  } catch {
    // Ignore error
  }
}

export function isMyReport(reportId: string | null | undefined): boolean {
  if (!reportId || typeof window === "undefined") return false;
  return getMyReportIds().includes(reportId);
}
