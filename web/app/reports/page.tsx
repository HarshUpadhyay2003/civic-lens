"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ReportsList, PageStatus } from "@/components/reports/ReportsList";
import { getStoredReportsWithImages } from "@/lib/report-store";
import { Report } from "@/types/report";
import { useGeolocation } from "@/hooks/useGeolocation";

export default function ReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [status, setStatus] = useState<PageStatus>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState<number>(0);

  // Optional background geolocation for distance sorting and radius filters
  const geo = useGeolocation();

  const handleRetry = useCallback(() => {
    setStatus("loading");
    setErrorMessage(null);
    setRetryKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let isMounted = true;

    getStoredReportsWithImages()
      .then((data) => {
        if (!isMounted) return;
        setReports(data);
        if (data.length === 0) {
          setStatus("empty");
        } else {
          setStatus("success");
        }
        setErrorMessage(null);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error("Failed to load reports:", err);
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to load reports from server database"
        );
        setStatus("error");
      });

    return () => {
      isMounted = false;
    };
  }, [retryKey]);

  return (
    <ReportsList
      reports={reports}
      status={status}
      errorMessage={errorMessage}
      onRetry={handleRetry}
      userCoords={geo.latitude != null && geo.longitude != null ? { latitude: geo.latitude, longitude: geo.longitude } : null}
    />
  );
}
