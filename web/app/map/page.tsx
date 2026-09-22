"use client";

import React, { useState, useEffect } from "react";
import { MapViewPlaceholder } from "@/components/map/MapViewPlaceholder";
import { getStoredReports } from "@/lib/report-store";
import { Report } from "@/types/report";

export default function MapPage() {
  const [reports, setReports] = useState<Report[]>([]);

  useEffect(() => {
    setReports(getStoredReports());
  }, []);

  return <MapViewPlaceholder reports={reports} />;
}
