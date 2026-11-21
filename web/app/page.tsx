"use client";

import React, { useState, useEffect, useCallback } from "react";
import { CitizenHome, HomeStatus } from "@/components/home/CitizenHome";
import { getStoredReportsWithImages } from "@/lib/report-store";
import { Report } from "@/types/report";
import { useGeolocation } from "@/hooks/useGeolocation";

export default function HomePage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [status, setStatus] = useState<HomeStatus>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState<number>(0);

  // Optional background geolocation to power accurate nearby distance calculation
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
        console.error("Failed to load reports on home page:", err);
        setErrorMessage(
          err instanceof Error ? err.message : "Unable to load reports. Please try again."
        );
        setStatus("error");
      });

    return () => {
      isMounted = false;
    };
  }, [retryKey]);

  return (
    <CitizenHome
      reports={reports}
      status={status}
      errorMessage={errorMessage}
      onRetry={handleRetry}
      userCoords={geo.latitude != null && geo.longitude != null ? { latitude: geo.latitude, longitude: geo.longitude } : null}
    />
  );
}
