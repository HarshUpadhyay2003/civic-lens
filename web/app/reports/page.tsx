"use client";

import React, { useState, useEffect } from "react";
import { ReportsList } from "@/components/reports/ReportsList";
import { getStoredReports } from "@/lib/report-store";
import { Report } from "@/types/report";

export default function ReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);

  useEffect(() => {
    setReports(getStoredReports());
  }, []);

  return <ReportsList reports={reports} />;
}
