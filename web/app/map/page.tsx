"use client";

import React, { useState, useEffect, useCallback } from "react";
import { GoogleMapView } from "@/components/map/GoogleMapView";
import { getStoredReportsWithImages } from "@/lib/report-store";
import { Report } from "@/types/report";
import { useGeolocation } from "@/hooks/useGeolocation";

export default function MapPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState<number>(0);

  // Background geolocation for shared community filter radius
  const geo = useGeolocation();

  const handleRetry = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setRetryKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let isMounted = true;

    getStoredReportsWithImages()
      .then((data) => {
        if (isMounted) {
          setReports(data);
          setError(null);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        console.warn("Failed to load reports on map page:", err);
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to connect to the reports service. Please check your connection."
          );
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [retryKey]);

  return (
    <GoogleMapView
      reports={reports}
      isLoading={isLoading}
      error={error}
      onRetry={handleRetry}
      userCoords={geo.latitude != null && geo.longitude != null ? { latitude: geo.latitude, longitude: geo.longitude } : null}
    />
  );
}
