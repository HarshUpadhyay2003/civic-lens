"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CameraCapture } from "@/components/capture/CameraCapture";
import { EvidenceReview } from "@/components/evidence/EvidenceReview";
import { ReportConfirmation } from "@/components/reports/ReportConfirmation";
import { saveStoredReport } from "@/lib/report-store";
import { EvidenceMetadata, Report, ReportCategory } from "@/types/report";
import { ReportSubmissionError } from "@/lib/errors";

type Step = "capture" | "review" | "confirmation";

export default function ReportPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("capture");
  const [capturedImage, setCapturedImage] = useState<string>("");
  const [evidenceMetadata, setEvidenceMetadata] =
    useState<EvidenceMetadata | null>(null);
  const [submittedReport, setSubmittedReport] = useState<Report | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [draftReportId, setDraftReportId] = useState<string | null>(null);

  const handleCaptured = (
    imageDataUrl: string,
    metadata: EvidenceMetadata
  ) => {
    setCapturedImage(imageDataUrl);
    setEvidenceMetadata(metadata);
    setSubmitError(null);
    setDraftReportId(null);
    setStep("review");
  };

  const handleReviewSubmit = async (
    category: ReportCategory,
    categoryLabel: string
  ) => {
    if (!evidenceMetadata || isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError(null);

    const reportId = draftReportId || `REP-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!draftReportId) {
      setDraftReportId(reportId);
    }

    const submittedAtTimestamp = new Date().toISOString();

    const newReport: Report = {
      id: reportId,
      image: capturedImage,
      latitude: evidenceMetadata.latitude,
      longitude: evidenceMetadata.longitude,
      gpsAccuracyMeters: evidenceMetadata.gpsAccuracyMeters,
      locationSource: evidenceMetadata.locationSource,
      locationStatus: evidenceMetadata.locationStatus,
      positionTimestamp: evidenceMetadata.positionTimestamp || null,
      capturedAt: evidenceMetadata.capturedAt,
      submittedAt: submittedAtTimestamp,
      category: category,
      categoryLabel: categoryLabel,
      userConfirmed: true,
      status: "REPORTED",
      groupedCount: 1,
    };

    try {
      const saved = await saveStoredReport(newReport);
      setSubmittedReport(saved || newReport);
      setStep("confirmation");
    } catch (err: unknown) {
      console.error("[ReportPage] Submission error caught:", err);

      if (err instanceof ReportSubmissionError) {
        setSubmitError(err.message);
      } else {
        const msg =
          err instanceof Error
            ? err.message
            : "Submission failed — an unexpected error occurred. Please try again.";
        setSubmitError(msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    if (typeof window !== "undefined" && window.history.state && window.history.state.idx > 0) {
      router.back();
    } else {
      router.push("/");
    }
  };

  if (step === "capture") {
    return (
      <CameraCapture onCapture={handleCaptured} onCancel={handleCancel} />
    );
  }

  if (step === "review" && evidenceMetadata) {
    return (
      <div className="relative min-h-screen">
        {submitError && (
          <div className="fixed top-4 left-4 right-4 z-50 p-4 rounded-2xl bg-error-container text-on-error-container text-xs font-semibold shadow-xl border border-error/40 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="material-symbols-outlined text-error text-[20px] shrink-0">
                wifi_off
              </span>
              <span className="leading-snug">{submitError}</span>
            </div>
            <button
              onClick={() => setSubmitError(null)}
              className="text-on-error-container hover:underline ml-2 shrink-0 font-bold"
            >
              Dismiss
            </button>
          </div>
        )}
        <EvidenceReview
          image={capturedImage}
          metadata={evidenceMetadata}
          onSubmit={handleReviewSubmit}
          onBack={() => setStep("capture")}
          isSubmitting={isSubmitting}
        />
      </div>
    );
  }

  if (step === "confirmation" && submittedReport) {
    return (
      <ReportConfirmation
        report={submittedReport}
        onDone={() => router.push("/reports")}
      />
    );
  }

  return null;
}
