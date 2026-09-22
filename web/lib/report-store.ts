import { INITIAL_REPORTS } from "./constants";
import { Report } from "@/types/report";

const STORAGE_KEY = "civiclens_reports_v0";

export function getStoredReports(): Report[] {
  if (typeof window === "undefined") {
    return INITIAL_REPORTS;
  }
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) {
      return JSON.parse(data);
    }
  } catch (e) {
    console.error("Failed to read reports from localStorage", e);
  }
  return INITIAL_REPORTS;
}

export function saveStoredReport(newReport: Report): Report[] {
  const reports = getStoredReports();
  const updated = [newReport, ...reports];
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to save report to localStorage", e);
    }
  }
  return updated;
}
