"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ReportsList, PageStatus } from "@/components/reports/ReportsList";
import { getStoredReportsWithImages } from "@/lib/report-store";
import { Report } from "@/types/report";

export default function ReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [status, setStatus] = useState<PageStatus>("loading");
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
        console.error("Failed to load reports:", err);
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to load reports from server database"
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
    <ReportsList
      reports={reports}
      status={status}
      errorMessage={errorMessage}
      onRetry={loadReports}
    />
  );
}
