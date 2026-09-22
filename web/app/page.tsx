"use client";

import React, { useState, useEffect } from "react";
import { CitizenHome } from "@/components/home/CitizenHome";
import { getStoredReports } from "@/lib/report-store";
import { Report } from "@/types/report";

export default function HomePage() {
  const [reports, setReports] = useState<Report[]>([]);

  useEffect(() => {
    setReports(getStoredReports());
  }, []);

  return <CitizenHome reports={reports} />;
}
