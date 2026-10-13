"use client";

import React, { useState, useEffect, useCallback } from "react";
import { CitizenHome, HomeStatus } from "@/components/home/CitizenHome";
import { getStoredReportsWithImages } from "@/lib/report-store";
import { Report } from "@/types/report";

export default function HomePage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [status, setStatus] = useState<HomeStatus>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadReports = useCallback(() => {
    let isMounted = true;
    setStatus("loading");
    setErrorMessage(null);

    getStoredReportsWithImages()
      .then((data) => {
        if (!isMounted) return;
        setReports(data);
        if (data.length === 0) {
          setStatus("empty");
        } else {
          setStatus("success");
        }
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
  }, []);

  useEffect(() => {
    const cleanup = loadReports();
    return cleanup;
  }, [loadReports]);

  return (
    <CitizenHome
      reports={reports}
      status={status}
      errorMessage={errorMessage}
      onRetry={loadReports}
    />
  );
}
