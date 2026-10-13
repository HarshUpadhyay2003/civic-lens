"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { ReportDetail } from "@/components/reports/ReportDetail";
import { getReportByIdWithImage } from "@/lib/report-store";
import { Report } from "@/types/report";
import { Header } from "@/components/navigation/Header";

export default function ReportDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    if (!id) {
      return;
    }
    getReportByIdWithImage(id)
      .then((data) => {
        if (isMounted) {
          setReport(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error("Failed to load report", err);
        if (isMounted) {
          setReport(null);
          setLoading(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.state && window.history.state.idx > 0) {
      router.back();
    } else {
      router.push("/reports");
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col min-h-screen bg-surface">
        <Header
          title="Report Detail"
          subtitle="Loading report"
          showBack
          onBack={handleBack}
          fallbackHref="/reports"
        />
        <main className="flex-1 flex items-center justify-center pt-16">
          <div className="flex flex-col items-center gap-2 text-on-surface-variant">
            <span className="material-symbols-outlined text-[32px] animate-spin text-primary">
              sync
            </span>
            <span className="text-xs font-medium">Loading report details…</span>
          </div>
        </main>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="flex flex-col min-h-screen bg-surface">
        <Header
          title="Report Not Found"
          subtitle="CivicLens Clean"
          showBack
          onBack={handleBack}
          fallbackHref="/reports"
        />
        <main className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto pt-16">
          <span className="material-symbols-outlined text-outline text-[40px] mb-2">
            search_off
          </span>
          <h1 className="text-base font-bold text-on-surface">Report Not Found</h1>
          <p className="text-xs text-on-surface-variant mt-1 mb-4">
            The requested report ID could not be found in local device storage.
          </p>
          <button
            onClick={() => router.push("/reports")}
            className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors shadow-sm"
          >
            Back to My Reports
          </button>
        </main>
      </div>
    );
  }

  return <ReportDetail report={report} onBack={handleBack} />;
}
