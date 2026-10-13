"use client";

import React, { useState, useEffect } from "react";
import { MapViewPlaceholder } from "@/components/map/MapViewPlaceholder";
import { getStoredReportsWithImages } from "@/lib/report-store";
import { Report } from "@/types/report";

export default function MapPage() {
  const [reports, setReports] = useState<Report[]>([]);

  useEffect(() => {
    let isMounted = true;
    getStoredReportsWithImages().then((data) => {
      if (isMounted) {
        setReports(data);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  return <MapViewPlaceholder reports={reports} />;
}
