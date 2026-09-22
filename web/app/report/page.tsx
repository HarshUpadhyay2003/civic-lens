"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CameraCapture } from "@/components/capture/CameraCapture";
import { EvidenceReview } from "@/components/evidence/EvidenceReview";
import { ReportConfirmation } from "@/components/reports/ReportConfirmation";
import { saveStoredReport } from "@/lib/report-store";
import { Report, ReportCategory } from "@/types/report";

type Step = "capture" | "review" | "confirmation";

export default function ReportPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("capture");
  const [capturedImage, setCapturedImage] = useState<string>("");
  const [submittedReport, setSubmittedReport] = useState<Report | null>(null);

  const handleCaptured = (imageDataUrl: string) => {
    setCapturedImage(imageDataUrl);
    setStep("review");
  };

  const handleReviewSubmit = (
    category: ReportCategory,
    categoryLabel: string
  ) => {
    const newReport: Report = {
      id: `REP-${Math.floor(1000 + Math.random() * 9000)}`,
      image: capturedImage,
      latitude: 28.6139 + (Math.random() - 0.5) * 0.01,
      longitude: 77.209 + (Math.random() - 0.5) * 0.01,
      gpsAccuracy: 5.5,
      capturedAt: "Just now",
      category: category,
      categoryLabel: categoryLabel,
      locationName: "Sector 12 curb · 4th Ave",
      sector: "Sector 12",
      aiObservation:
        "Evidence analysis: Waste items identified near public curb.",
      aiConfidence: 89,
      userConfirmed: true,
      status: "REPORTED",
      groupedCount: 1,
    };

    saveStoredReport(newReport);
    setSubmittedReport(newReport);
    setStep("confirmation");
  };

  const handleCancel = () => {
    router.push("/");
  };

  if (step === "capture") {
    return (
      <CameraCapture onCapture={handleCaptured} onCancel={handleCancel} />
    );
  }

  if (step === "review") {
    return (
      <EvidenceReview
        image={capturedImage}
        onSubmit={handleReviewSubmit}
        onBack={() => setStep("capture")}
      />
    );
  }

  if (step === "confirmation" && submittedReport) {
    return (
      <ReportConfirmation
        report={submittedReport}
        onDone={() => router.push("/")}
      />
    );
  }

  return null;
}
