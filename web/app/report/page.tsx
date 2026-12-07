"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CameraCapture } from "@/components/capture/CameraCapture";
import { EvidenceReview } from "@/components/evidence/EvidenceReview";
import { ReportConfirmation } from "@/components/reports/ReportConfirmation";
import { saveStoredReport } from "@/lib/report-store";
import { CanonicalLocationSnapshot, EvidenceMetadata, Report, ReportCategory } from "@/types/report";
import { ReportSubmissionError } from "@/lib/errors";
import { isGpsTestModeEnabled, recordGpsTestObservation, PhysicalPointLabel } from "@/lib/gps-test-store";
import { recordMyReportId } from "@/lib/user-store";
import { resolveGeneralizedLocationLabel } from "@/lib/map-utils";
import { useGeolocation } from "@/hooks/useGeolocation";
import { validateLocationReadiness } from "@/lib/map-utils";

type Step = "capture" | "review" | "confirmation";

function generateReportId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `REP-${crypto.randomUUID()}`;
  }
  const rand = Math.random().toString(36).substring(2, 10);
  return `REP-${Date.now()}-${rand}`;
}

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

  // Single persistent geolocation hook owned by ReportPage across screens
  const geo = useGeolocation();

  // Explicit location refresh: only updates the canonical snapshot when the citizen intentionally requests it
  const handleRefreshLocation = () => {
    if (geo.latitude == null || geo.longitude == null) return;
    const nowIso = new Date().toISOString();
    const newSnapshot: CanonicalLocationSnapshot = {
      latitude: geo.latitude,
      longitude: geo.longitude,
      gpsAccuracyMeters: geo.accuracy,
      positionTimestamp: geo.positionTimestamp || nowIso,
      locationStatus: geo.status,
      locationSource: "device_geolocation",
      acquisitionStartTime: geo.acquisitionStartTime || null,
      acquisitionEndTime: geo.acquisitionEndTime || nowIso,
      acquisitionDurationMs: geo.acquisitionDurationMs || null,
      isExplicitlyRefreshed: true,
      refreshedAt: nowIso,
    };

    setEvidenceMetadata((prev) =>
      prev
        ? {
            ...prev,
            latitude: newSnapshot.latitude,
            longitude: newSnapshot.longitude,
            gpsAccuracyMeters: newSnapshot.gpsAccuracyMeters,
            positionTimestamp: newSnapshot.positionTimestamp,
            locationStatus: newSnapshot.locationStatus,
            acquisitionEndTime: newSnapshot.acquisitionEndTime,
            acquisitionDurationMs: newSnapshot.acquisitionDurationMs,
            locationSnapshot: newSnapshot,
            isExplicitlyRefreshed: true,
          }
        : prev
    );
  };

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

    // Mandatory GPS enforcement: reject client-side before persistence or network calls
    const readiness = validateLocationReadiness(evidenceMetadata);
    if (!readiness.isReady) {
      setSubmitError("A valid GPS location fix is required before submitting a report.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    const reportId = draftReportId || generateReportId();
    if (!draftReportId) {
      setDraftReportId(reportId);
    }

    const submittedAtTimestamp = new Date().toISOString();
    const isTestAtSubmission = isGpsTestModeEnabled();
    const isTestAtCapture = evidenceMetadata.isTestData ?? isTestAtSubmission;
    const isTest = isTestAtCapture || isTestAtSubmission;

    const nearbyArea = await resolveGeneralizedLocationLabel(
      evidenceMetadata.latitude,
      evidenceMetadata.longitude
    );

    const newReport: Report = {
      id: reportId,
      image: capturedImage,
      nearbyArea,
      generalizedLocationLabel: nearbyArea,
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
      isTestData: isTest ? true : undefined,
      locationSnapshot: evidenceMetadata.locationSnapshot ?? null,
      isExplicitlyRefreshed: evidenceMetadata.isExplicitlyRefreshed ?? false,
    };

    try {
      const saved = await saveStoredReport(newReport);
      // Record pseudonymous user ownership in local browser store for My Reports view
      recordMyReportId(newReport.id);

      if (isTest) {
        await recordGpsTestObservation({
          reportId: newReport.id,
          testingModeActiveAtCapture: isTestAtCapture,
          testingModeActiveAtSubmission: isTestAtSubmission,
          physicalPointLabel: (evidenceMetadata.physicalPointLabel as PhysicalPointLabel | undefined) ?? undefined,
          plannedOffsetMeters: evidenceMetadata.plannedOffsetMeters ?? undefined,
          movementCondition: evidenceMetadata.movementCondition ?? undefined,
          testBatchId: evidenceMetadata.testBatchId ?? undefined,
          physicalTargetId: evidenceMetadata.physicalTargetId ?? undefined,
          approxMovementSteps: evidenceMetadata.approxMovementSteps ?? undefined,
          movementDistanceEstimateMeters: evidenceMetadata.movementDistanceEstimateMeters ?? undefined,
          latitude: evidenceMetadata.latitude,
          longitude: evidenceMetadata.longitude,
          gpsAccuracyMeters: evidenceMetadata.gpsAccuracyMeters,
          positionTimestamp: evidenceMetadata.positionTimestamp || null,
          capturedAt: evidenceMetadata.capturedAt,
          gpsAcquisitionStartTime: evidenceMetadata.acquisitionStartTime || null,
          gpsAcquisitionEndTime: evidenceMetadata.acquisitionEndTime || evidenceMetadata.positionTimestamp || evidenceMetadata.capturedAt,
          gpsAcquisitionDurationMs: evidenceMetadata.acquisitionDurationMs || null,
          locationStatus: evidenceMetadata.locationStatus,
          locationSource: evidenceMetadata.locationSource,
          locationErrorMessage: null,
          reportCategory: category,
          submissionTimestamp: submittedAtTimestamp,
          submissionSuccess: true,
          submissionError: null,
          locationMetadata: {
            userConfirmed: newReport.userConfirmed,
            status: newReport.status,
          },
          locationSnapshot: evidenceMetadata.locationSnapshot ?? null,
          isExplicitlyRefreshed: evidenceMetadata.isExplicitlyRefreshed ?? false,
        }).catch((e) => console.warn("Failed to record GPS test observation:", e));
      }

      setSubmittedReport(saved || newReport);
      setStep("confirmation");
    } catch (err: unknown) {
      console.error("[ReportPage] Submission error caught:", err);

      if (isTest) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        await recordGpsTestObservation({
          reportId: newReport.id,
          testingModeActiveAtCapture: isTestAtCapture,
          testingModeActiveAtSubmission: isTestAtSubmission,
          physicalPointLabel: (evidenceMetadata.physicalPointLabel as PhysicalPointLabel | undefined) ?? undefined,
          plannedOffsetMeters: evidenceMetadata.plannedOffsetMeters ?? undefined,
          movementCondition: evidenceMetadata.movementCondition ?? undefined,
          testBatchId: evidenceMetadata.testBatchId ?? undefined,
          physicalTargetId: evidenceMetadata.physicalTargetId ?? undefined,
          approxMovementSteps: evidenceMetadata.approxMovementSteps ?? undefined,
          movementDistanceEstimateMeters: evidenceMetadata.movementDistanceEstimateMeters ?? undefined,
          latitude: evidenceMetadata.latitude,
          longitude: evidenceMetadata.longitude,
          gpsAccuracyMeters: evidenceMetadata.gpsAccuracyMeters,
          positionTimestamp: evidenceMetadata.positionTimestamp || null,
          capturedAt: evidenceMetadata.capturedAt,
          gpsAcquisitionStartTime: evidenceMetadata.acquisitionStartTime || null,
          gpsAcquisitionEndTime: evidenceMetadata.acquisitionEndTime || evidenceMetadata.positionTimestamp || evidenceMetadata.capturedAt,
          gpsAcquisitionDurationMs: evidenceMetadata.acquisitionDurationMs || null,
          locationStatus: evidenceMetadata.locationStatus,
          locationSource: evidenceMetadata.locationSource,
          locationErrorMessage: errorMsg,
          reportCategory: category,
          submissionTimestamp: submittedAtTimestamp,
          submissionSuccess: false,
          submissionError: errorMsg,
          locationMetadata: {
            userConfirmed: newReport.userConfirmed,
            status: newReport.status,
          },
          locationSnapshot: evidenceMetadata.locationSnapshot ?? null,
          isExplicitlyRefreshed: evidenceMetadata.isExplicitlyRefreshed ?? false,
        }).catch((e) => console.warn("Failed to record failed GPS test observation:", e));
      }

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
      <CameraCapture geo={geo} onCapture={handleCaptured} onCancel={handleCancel} />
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
          onRetryLocation={geo.retry}
          onRefreshLocation={handleRefreshLocation}
          liveFix={geo}
          isSubmitting={isSubmitting}
        />
      </div>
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
