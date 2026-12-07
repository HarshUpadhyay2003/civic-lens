/**
 * CivicLens Clean — Frontend API Client
 * Routes all report and media operations to the FastAPI backend via runtime config (FASTAPI_URL).
 */

import { Report } from "@/types/report";
import { CONSENT_NOTICE_VERSION, getStoredConsent } from "@/components/PrivacyConsentModal";
import { getRuntimeConfig } from "./runtime-config";

export async function getFastApiBaseUrl(): Promise<string> {
  const cfg = await getRuntimeConfig();
  return cfg.fastapiUrl.replace(/\/+$/, "");
}

export interface SubmitReportResult {
  report: Report;
  serverDiagnostic?: Record<string, unknown>;
}

export interface ReportFilterQuery {
  status?: string;
  category?: string;
  days?: number;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  sort?: "nearest" | "newest" | "oldest";
}

export const ApiAdapter = {
  /**
   * Fetches reports from the FastAPI backend with optional filter query parameters.
   */
  async fetchReports(filters?: ReportFilterQuery): Promise<Report[]> {
    const params = new URLSearchParams();
    if (filters?.status && filters.status !== "all") {
      params.set("status", filters.status);
    }
    if (filters?.category && filters.category !== "all") {
      params.set("category", filters.category);
    }
    if (typeof filters?.days === "number") {
      params.set("days", String(filters.days));
    }
    if (typeof filters?.lat === "number" && typeof filters?.lng === "number") {
      params.set("lat", String(filters.lat));
      params.set("lng", String(filters.lng));
    }
    if (typeof filters?.radiusKm === "number") {
      params.set("radius_km", String(filters.radiusKm));
    }
    if (filters?.sort) {
      params.set("sort", filters.sort);
    }

    const qs = params.toString();
    const baseUrl = await getFastApiBaseUrl();
    const targetUrl = `${baseUrl}/api/v1/reports${qs ? `?${qs}` : ""}`;
    const res = await fetch(targetUrl, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`FastAPI GET /reports returned ${res.status}`);
    }

    const items = await res.json();
    return (items || []).map((item: Record<string, unknown>) => {
      let imgUrl = typeof item.image === "string" ? item.image : "";
      if (imgUrl.startsWith("/api/v1/")) {
        imgUrl = `${baseUrl}${imgUrl}`;
      }

      return {
        id: item.id as string,
        referenceCode: item.referenceCode as string | undefined,
        nearbyArea: (item.nearbyArea as string) || (item.generalizedLocationLabel as string) || undefined,
        generalizedLocationLabel: (item.generalizedLocationLabel as string) || (item.nearbyArea as string) || undefined,
        category: item.category as Report["category"],
        categoryLabel: item.categoryLabel as string,
        status: (item.status as string) || "REPORTED",
        userConfirmed: item.userConfirmed !== false,
        groupedCount: typeof item.groupedCount === "number" ? item.groupedCount : 1,
        latitude: item.latitude as number,
        longitude: item.longitude as number,
        gpsAccuracyMeters: typeof item.gpsAccuracyMeters === "number" ? item.gpsAccuracyMeters : null,
        locationSource: (item.locationSource as Report["locationSource"]) || "device_geolocation",
        locationStatus: (item.locationStatus as Report["locationStatus"]) || "SUCCESS",
        positionTimestamp: item.positionTimestamp as string | null,
        capturedAt: item.capturedAt as string,
        submittedAt: item.submittedAt as string,
        image: imgUrl,
      } as Report;
    });
  },

  /**
   * Fetches a single report by ID or public reference code from FastAPI backend.
   */
  async fetchReportById(id: string): Promise<Report | null> {
    const baseUrl = await getFastApiBaseUrl();
    const targetUrl = `${baseUrl}/api/v1/reports/${encodeURIComponent(id)}`;
    const res = await fetch(targetUrl, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`FastAPI GET /reports/${id} returned ${res.status}`);
    }

    const item = await res.json();
    let imgUrl = typeof item.image === "string" ? item.image : "";
    if (imgUrl.startsWith("/api/v1/")) {
      imgUrl = `${baseUrl}${imgUrl}`;
    }

    return {
      id: item.id,
      referenceCode: item.referenceCode,
      nearbyArea: (item.nearbyArea as string) || (item.generalizedLocationLabel as string) || undefined,
      generalizedLocationLabel: (item.generalizedLocationLabel as string) || (item.nearbyArea as string) || undefined,
      category: item.category,
      categoryLabel: item.categoryLabel,
      status: item.status || "REPORTED",
      userConfirmed: item.userConfirmed !== false,
      groupedCount: item.groupedCount || 1,
      latitude: item.latitude,
      longitude: item.longitude,
      gpsAccuracyMeters: item.gpsAccuracyMeters ?? null,
      locationSource: item.locationSource || "device_geolocation",
      locationStatus: item.locationStatus || "SUCCESS",
      positionTimestamp: item.positionTimestamp || null,
      capturedAt: item.capturedAt,
      submittedAt: item.submittedAt,
      image: imgUrl,
    } as Report;
  },

  /**
   * Submits a report to the FastAPI backend.
   */
  async submitReport(report: Report): Promise<SubmitReportResult> {
    const baseUrl = await getFastApiBaseUrl();
    const targetUrl = `${baseUrl}/api/v1/reports`;
    const storedConsent = getStoredConsent();
    const payload = {
      ...report,
      consentNoticeVersion: report.consentNoticeVersion || storedConsent?.version || CONSENT_NOTICE_VERSION,
      consentAcceptedAt: report.consentAcceptedAt ?? storedConsent?.acceptedAt ?? new Date().toISOString(),
    };

    const res = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const errMsg = errData.detail || errData.error || `FastAPI submission failed with status ${res.status}`;
      const error = new Error(errMsg) as Error & { status?: number };
      error.status = res.status;
      throw error;
    }

    const saved = await res.json();
    let imgUrl = typeof saved.image === "string" ? saved.image : `idb:${saved.id}`;
    if (imgUrl.startsWith("/api/v1/")) {
      imgUrl = `${baseUrl}${imgUrl}`;
    }

    return {
      report: {
        ...report,
        id: saved.id,
        referenceCode: saved.referenceCode,
        status: saved.status || "REPORTED",
        image: imgUrl,
      },
    };
  },
};
