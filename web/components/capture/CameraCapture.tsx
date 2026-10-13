"use client";

import React, { useState, useRef, useEffect } from "react";
import { Header } from "../navigation/Header";
import { BottomNav } from "../navigation/BottomNav";
import { useGeolocation } from "@/hooks/useGeolocation";
import { EvidenceMetadata, ImageOptimizationDiagnostics } from "@/types/report";
import { formatLocationStatus } from "@/lib/format-utils";
import { optimizeImage } from "@/lib/image-optimizer";
import { BenchmarkProfileSelector } from "../debug/BenchmarkProfileSelector";

interface CameraCaptureProps {
  onCapture: (imageDataUrl: string, metadata: EvidenceMetadata) => void;
  onCancel: () => void;
}

export function CameraCapture({ onCapture, onCancel }: CameraCaptureProps) {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [capturedAtTimestamp, setCapturedAtTimestamp] = useState<string | null>(null);
  const [isOptimizing, setIsOptimizing] = useState<boolean>(false);
  const [diagnostics, setDiagnostics] = useState<ImageOptimizationDiagnostics | null>(null);

  const geo = useGeolocation();

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  // Clean up Object URL on unmount or retake to prevent memory leaks
  useEffect(() => {
    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [objectUrl]);

  const processFile = async (file: File) => {
    setErrorMessage(null);
    if (!file.type.startsWith("image/")) {
      setErrorMessage("Please select a valid image file (JPEG, PNG, WebP).");
      return;
    }

    setIsOptimizing(true);
    try {
      const url = URL.createObjectURL(file);
      setObjectUrl(url);

      const capturedTs = new Date().toISOString();

      // Client-side image optimization BEFORE HTTP POST
      const result = await optimizeImage(file);
      setSelectedImage(result.dataUrl);
      setDiagnostics(result.diagnostics);
      setCapturedAtTimestamp(capturedTs);
    } catch (e) {
      console.error("Error optimizing image file", e);
      setErrorMessage(
        e instanceof Error
          ? e.message
          : "Image processing failed. Try choosing from gallery."
      );
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleCameraChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleGalleryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const triggerCamera = () => {
    setErrorMessage(null);
    if (cameraInputRef.current) {
      cameraInputRef.current.click();
    }
  };

  const triggerGallery = () => {
    setErrorMessage(null);
    if (galleryInputRef.current) {
      galleryInputRef.current.click();
    }
  };

  const handleContinue = () => {
    if (selectedImage) {
      const metadata: EvidenceMetadata = {
        capturedAt: capturedAtTimestamp || new Date().toISOString(),
        positionTimestamp: geo.positionTimestamp || null,
        latitude: geo.latitude,
        longitude: geo.longitude,
        gpsAccuracyMeters: geo.accuracy,
        locationSource: "device_geolocation",
        locationStatus: geo.status,
        imageOptimization: diagnostics || undefined,
      };
      onCapture(selectedImage, metadata);
    }
  };

  const handleRetake = () => {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      setObjectUrl(null);
    }
    setSelectedImage(null);
    setCapturedAtTimestamp(null);
    setDiagnostics(null);
    setErrorMessage(null);
    if (cameraInputRef.current) cameraInputRef.current.value = "";
    if (galleryInputRef.current) galleryInputRef.current.value = "";
  };

  const { pillText, warningText } = formatLocationStatus(geo.status, geo.accuracy);

  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Header
        title="File Report"
        subtitle="CivicLens Evidence Capture"
        showBack
        onBack={onCancel}
        fallbackHref="/"
      />

      <main className="flex-1 flex flex-col items-center w-full pt-16 pb-20 max-w-md mx-auto">
        {/* Hidden Camera Input targeting rear camera */}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          ref={cameraInputRef}
          onChange={handleCameraChange}
          className="hidden"
        />

        {/* Hidden Gallery Input Fallback */}
        <input
          type="file"
          accept="image/*"
          ref={galleryInputRef}
          onChange={handleGalleryChange}
          className="hidden"
        />

        <div className="flex flex-col items-center w-full px-4 pt-3 pb-2 select-none gap-3">
          {/* Development Benchmark Compression Profile Selector */}
          <div className="w-full">
            <BenchmarkProfileSelector />
          </div>

          {/* Camera Preview Stage */}
          <div className="relative w-full aspect-[4/3] min-h-[220px] max-h-[340px] rounded-2xl overflow-hidden bg-inverse-surface shadow-md flex flex-col justify-between p-3.5 border border-surface-container-high shrink-0">
            {isOptimizing ? (
              <div className="absolute inset-0 w-full h-full bg-inverse-surface flex flex-col items-center justify-center text-surface-container-lowest p-4 text-center z-30">
                <span className="material-symbols-outlined text-[36px] text-primary animate-spin mb-2">
                  sync
                </span>
                <span className="text-sm font-semibold">
                  Optimizing evidence image...
                </span>
                <p className="text-[11px] text-outline-variant mt-1">
                  Resizing canvas &amp; compressing JPEG for upload speed
                </p>
              </div>
            ) : selectedImage ? (
              <img
                src={selectedImage}
                alt="Captured real evidence"
                className="absolute inset-0 w-full h-full object-cover z-0"
              />
            ) : (
              <div className="absolute inset-0 w-full h-full bg-inverse-surface flex flex-col items-center justify-center text-surface-container-lowest p-4 text-center z-0">
                <span className="material-symbols-outlined text-[40px] text-primary-fixed mb-1 animate-bounce">
                  photo_camera
                </span>
                <span className="text-sm font-semibold">
                  Tap shutter to capture photo
                </span>
                <p className="text-[11px] text-outline-variant mt-0.5 max-w-xs leading-tight">
                  Rear camera will open automatically on mobile devices.
                </p>
              </div>
            )}

            {/* Rule-of-Thirds Grid Overlay */}
            <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between opacity-20">
              <div className="w-full h-[33.33%] border-b border-surface-container-lowest/60"></div>
              <div className="w-full h-[33.33%] border-b border-surface-container-lowest/60"></div>
            </div>
            <div className="absolute inset-0 pointer-events-none z-10 flex justify-between opacity-20">
              <div className="h-full w-[33.33%] border-r border-surface-container-lowest/60"></div>
              <div className="h-full w-[33.33%] border-r border-surface-container-lowest/60"></div>
            </div>

            {/* Reticle Framing Guide (Optical Center) */}
            <div className="absolute inset-0 pointer-events-none z-10 flex items-center justify-center">
              <div className="relative w-36 h-36 rounded-2xl">
                <span className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-surface-container-lowest/80 rounded-tl-lg"></span>
                <span className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-surface-container-lowest/80 rounded-tr-lg"></span>
                <span className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-surface-container-lowest/80 rounded-bl-lg"></span>
                <span className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-surface-container-lowest/80 rounded-br-lg"></span>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-2 h-[1.5px] bg-surface-container-lowest/60"></div>
                  <div className="h-2 w-[1.5px] bg-surface-container-lowest/60 -ml-[2px]"></div>
                </div>
              </div>
            </div>

            {/* Real Dynamic Location Indicator Pill (Top-Left of Preview) */}
            <div className="relative z-20 self-start">
              <div className="inline-flex items-center gap-1.5 bg-inverse-surface/85 backdrop-blur-md px-3 py-1 rounded-full shadow-sm max-w-[90%]">
                <span className="material-symbols-outlined text-primary-fixed text-[15px] shrink-0">
                  {geo.status === "ACQUIRING" || geo.status === "IDLE"
                    ? "sync"
                    : geo.status === "SUCCESS" || geo.status === "LOW_ACCURACY"
                    ? "location_on"
                    : "location_off"}
                </span>
                <span className="text-[11px] text-surface-container-lowest font-medium truncate">
                  {pillText}
                </span>
              </div>
            </div>

            {/* Evidence Status Indicator (Bottom-Left of Preview) */}
            <div className="relative z-20 self-start mt-auto">
              <div className="inline-flex items-center gap-2 bg-surface-container-lowest/95 backdrop-blur-md px-2.5 py-1 rounded-xl shadow-md border border-outline-variant/30">
                <div className="relative flex items-center justify-center w-3.5 h-3.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      geo.status === "SUCCESS"
                        ? "bg-secondary"
                        : geo.status === "LOW_ACCURACY"
                        ? "bg-warning"
                        : "bg-primary"
                    }`}
                  ></span>
                  <span className="absolute w-3 h-3 rounded-full border border-secondary/40 animate-ping"></span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[11px] text-on-surface font-semibold tracking-tight">
                    {selectedImage
                      ? "Real evidence captured"
                      : "Evidence capture ready"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Location Warning / Permission Denied Notification Banner */}
          {warningText && (
            <div className="p-2.5 rounded-xl bg-surface-container-high text-on-surface flex items-center justify-between text-xs gap-2 border border-outline-variant/40">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="material-symbols-outlined text-warning text-[16px] shrink-0">
                  warning
                </span>
                <span className="truncate text-[11px]">{warningText}</span>
              </div>
            </div>
          )}

          {geo.status === "PERMISSION_DENIED" && (
            <div className="p-2.5 rounded-xl bg-error-container text-on-error-container flex items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="material-symbols-outlined text-error text-[16px] shrink-0">
                  location_disabled
                </span>
                <span className="truncate text-[11px]">
                  Location access is needed to attach evidence.
                </span>
              </div>
              <button
                onClick={geo.retry}
                className="px-2 py-0.5 rounded-lg bg-error text-on-error font-semibold text-[10px] shrink-0"
              >
                Try again
              </button>
            </div>
          )}

          {/* Error Notice */}
          {errorMessage && (
            <div className="p-2.5 rounded-xl bg-error-container text-on-error-container flex items-center justify-between text-xs gap-2">
              <span className="text-[11px] truncate">{errorMessage}</span>
              <button
                onClick={triggerGallery}
                className="px-2 py-0.5 rounded-lg bg-error text-on-error font-semibold text-[10px] shrink-0"
              >
                Choose Photo
              </button>
            </div>
          )}

          {/* Capture Controls Deck */}
          <div className="flex flex-col items-center pt-2 pb-1 w-full">
            {selectedImage ? (
              <div className="flex items-center justify-center gap-3 w-full max-w-xs">
                <button
                  onClick={handleRetake}
                  className="flex-1 h-11 rounded-xl bg-surface-container text-on-surface text-xs font-semibold hover:bg-surface-container-high active:scale-95 transition-all flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    refresh
                  </span>
                  <span>Retake</span>
                </button>
                <button
                  onClick={handleContinue}
                  className="flex-1 h-11 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container active:scale-95 transition-all flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <span>Continue</span>
                  <span className="material-symbols-outlined text-[18px]">
                    arrow_forward
                  </span>
                </button>
              </div>
            ) : (
              /* Compact Horizontal Controls: Gallery LEFT of Shutter */
              <div className="relative flex items-center justify-center w-full max-w-xs my-1">
                <button
                  aria-label="Upload photo from gallery"
                  onClick={triggerGallery}
                  className="absolute left-6 flex flex-col items-center gap-0.5 text-on-surface-variant hover:text-on-surface active:scale-95 transition-all"
                >
                  <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center shadow-sm">
                    <span className="material-symbols-outlined text-[20px]">
                      photo_library
                    </span>
                  </div>
                  <span className="text-[9px] font-medium">Gallery</span>
                </button>

                <button
                  aria-label="Open Camera"
                  onClick={triggerCamera}
                  className="relative group p-1 rounded-full flex items-center justify-center transition-transform active:scale-90"
                >
                  <span className="absolute inset-0 rounded-full border-[3px] border-primary-container group-hover:border-primary transition-colors"></span>
                  <div className="w-14 h-14 rounded-full bg-surface-container-lowest shadow-md flex items-center justify-center">
                    <div className="w-11 h-11 rounded-full bg-surface-container-lowest border-[2px] border-surface-container flex items-center justify-center">
                      <span className="material-symbols-outlined text-primary text-[24px]">
                        photo_camera
                      </span>
                    </div>
                  </div>
                </button>
              </div>
            )}

            {/* Guidance Note */}
            <div className="flex items-center justify-center gap-1.5 mt-2 w-full max-w-xs text-center">
              <span className="material-symbols-outlined text-outline text-[16px] shrink-0">
                info
              </span>
              <p className="text-[11px] text-on-surface-variant leading-tight text-left">
                Keep waste and surrounding curb markers in clear daylight frame.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Primary Citizen Shell Bottom Navigation */}
      <BottomNav />
    </div>
  );
}
