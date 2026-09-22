"use client";

import React, { useState, useRef, useEffect } from "react";
import { Header } from "../navigation/Header";

interface CameraCaptureProps {
  onCapture: (imageDataUrl: string) => void;
  onCancel: () => void;
}

export function CameraCapture({ onCapture, onCancel }: CameraCaptureProps) {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [gridOn, setGridOn] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [capturedTime, setCapturedTime] = useState<string>("");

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

  const processFile = (file: File) => {
    setErrorMessage(null);
    if (!file.type.startsWith("image/")) {
      setErrorMessage("Please select a valid image file (JPEG, PNG, WebP).");
      return;
    }

    try {
      const url = URL.createObjectURL(file);
      setObjectUrl(url);

      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setSelectedImage(event.target.result as string);
          setCapturedTime(
            new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })
          );
        }
      };
      reader.onerror = () => {
        setErrorMessage("Could not read the captured image. Please try again.");
      };
      reader.readAsDataURL(file);
    } catch (e) {
      console.error("Error capturing image file", e);
      setErrorMessage("Image processing failed. Try choosing from gallery.");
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

  const triggerRearCamera = () => {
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
      onCapture(selectedImage);
    }
  };

  const handleRetake = () => {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      setObjectUrl(null);
    }
    setSelectedImage(null);
    setErrorMessage(null);
    if (cameraInputRef.current) cameraInputRef.current.value = "";
    if (galleryInputRef.current) galleryInputRef.current.value = "";
  };

  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Header
        title="File Incident"
        subtitle="CivicLens PWA Capture"
        showBack
        onBack={onCancel}
      />

      <main className="flex-1 flex flex-col relative w-full pt-16 pb-safe bg-surface max-w-md mx-auto">
        {/* Hidden Camera Input with Rear Camera Capture */}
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

        <div className="flex flex-col w-full pb-6 select-none">
          {/* Viewfinder / Preview Stage */}
          <div className="relative w-full aspect-[4/5] max-h-[60vh] overflow-hidden rounded-b-3xl bg-inverse-surface shadow-md flex flex-col justify-between p-4">
            {selectedImage ? (
              <img
                src={selectedImage}
                alt="Captured real evidence"
                className="absolute inset-0 w-full h-full object-cover z-0"
              />
            ) : (
              <div className="absolute inset-0 w-full h-full bg-inverse-surface flex flex-col items-center justify-center text-surface-container-lowest p-6 text-center z-0">
                <span className="material-symbols-outlined text-[48px] text-primary-fixed mb-2 animate-bounce">
                  photo_camera
                </span>
                <span className="text-base font-semibold">
                  Tap shutter to open device camera
                </span>
                <p className="text-xs text-outline-variant mt-1 max-w-xs">
                  Rear-facing camera will open automatically on mobile devices.
                </p>
              </div>
            )}

            {/* Rule-of-Thirds Grid Overlay */}
            {gridOn && (
              <>
                <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between opacity-25">
                  <div className="w-full h-[33.33%] border-b border-surface-container-lowest/60"></div>
                  <div className="w-full h-[33.33%] border-b border-surface-container-lowest/60"></div>
                </div>
                <div className="absolute inset-0 pointer-events-none z-10 flex justify-between opacity-25">
                  <div className="h-full w-[33.33%] border-r border-surface-container-lowest/60"></div>
                  <div className="h-full w-[33.33%] border-r border-surface-container-lowest/60"></div>
                </div>
              </>
            )}

            {/* Reticle Framing Bracket */}
            <div className="absolute inset-0 pointer-events-none z-10 flex items-center justify-center">
              <div className="relative w-48 h-48 rounded-2xl">
                <span className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-surface-container-lowest/80 rounded-tl-lg"></span>
                <span className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-surface-container-lowest/80 rounded-tr-lg"></span>
                <span className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-surface-container-lowest/80 rounded-bl-lg"></span>
                <span className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-surface-container-lowest/80 rounded-br-lg"></span>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-2.5 h-[1.5px] bg-surface-container-lowest/60"></div>
                  <div className="h-2.5 w-[1.5px] bg-surface-container-lowest/60 -ml-[2px]"></div>
                </div>
              </div>
            </div>

            {/* Top Viewfinder Status Overlay */}
            <div className="relative z-20 flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 bg-inverse-surface/85 backdrop-blur-md px-3 py-1.5 rounded-full shadow-sm">
                <span className="material-symbols-outlined text-primary-fixed text-[18px]">
                  location_on
                </span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs text-surface-container-lowest font-medium truncate">
                    Sector 12
                  </span>
                  <span className="w-1 h-1 rounded-full bg-outline-variant/60 shrink-0"></span>
                  <span className="font-mono text-[10px] text-primary-fixed shrink-0">
                    GPS pending (V0.2)
                  </span>
                </div>
              </div>

              <button
                aria-label="Toggle grid"
                onClick={() => setGridOn(!gridOn)}
                className="w-9 h-9 rounded-full bg-inverse-surface/85 backdrop-blur-md flex items-center justify-center text-surface-container-lowest hover:bg-inverse-surface active:scale-95 transition-all shadow-sm"
              >
                <span className="material-symbols-outlined text-[19px]">
                  {gridOn ? "grid_on" : "grid_off"}
                </span>
              </button>
            </div>

            {/* Dynamic AI Detection HUD Badge */}
            <div className="relative z-20 self-start mt-auto mb-2">
              <div className="inline-flex items-center gap-2.5 bg-surface-container-lowest/95 backdrop-blur-md px-3 py-2 rounded-xl shadow-lg border border-outline-variant/30">
                <div className="relative flex items-center justify-center w-5 h-5">
                  <span className="w-2.5 h-2.5 rounded-full bg-secondary"></span>
                  <span className="absolute w-4 h-4 rounded-full border border-secondary/40 animate-ping"></span>
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-on-surface font-semibold tracking-tight">
                      {selectedImage
                        ? "Real evidence captured"
                        : "Ready for evidence"}
                    </span>
                    <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-surface-container-high text-primary font-medium">
                      {selectedImage ? capturedTime || "Captured" : "V0.1 Mobile"}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-on-surface-variant">
                    {selectedImage
                      ? "Tap Review to select category"
                      : "Center waste in frame"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Error Notice if camera fails */}
          {errorMessage && (
            <div className="mx-4 mt-3 p-3 rounded-xl bg-error-container text-on-error-container flex items-center justify-between text-xs gap-2">
              <span>{errorMessage}</span>
              <button
                onClick={triggerGallery}
                className="px-2.5 py-1 rounded-lg bg-error text-on-error font-semibold text-[11px] shrink-0"
              >
                Choose Photo
              </button>
            </div>
          )}

          {/* Controls Deck */}
          <div className="flex flex-col items-center px-4 pt-5 pb-2">
            {selectedImage ? (
              <div className="flex items-center justify-center gap-3 w-full max-w-xs mb-4">
                <button
                  onClick={handleRetake}
                  className="flex-1 h-12 rounded-xl bg-surface-container text-on-surface text-xs font-semibold hover:bg-surface-container-high active:scale-95 transition-all flex items-center justify-center gap-2 shadow-sm"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    refresh
                  </span>
                  <span>Retake</span>
                </button>
                <button
                  onClick={handleContinue}
                  className="flex-1 h-12 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container active:scale-95 transition-all flex items-center justify-center gap-2 shadow-sm"
                >
                  <span>Continue</span>
                  <span className="material-symbols-outlined text-[20px]">
                    arrow_forward
                  </span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-around w-full max-w-xs px-4 mb-4">
                {/* Photo Library Fallback */}
                <button
                  aria-label="Upload photo from library"
                  onClick={triggerGallery}
                  className="flex flex-col items-center gap-1 text-on-surface-variant hover:text-on-surface active:scale-95 transition-all"
                >
                  <div className="w-11 h-11 rounded-full bg-surface-container flex items-center justify-center">
                    <span className="material-symbols-outlined text-[22px]">
                      photo_library
                    </span>
                  </div>
                  <span className="text-[10px] font-medium">Gallery</span>
                </button>

                {/* Primary Camera Shutter */}
                <button
                  aria-label="Open Camera"
                  onClick={triggerRearCamera}
                  className="relative group p-1.5 rounded-full flex items-center justify-center transition-transform active:scale-90"
                >
                  <span className="absolute inset-0 rounded-full border-[4px] border-primary-container group-hover:border-primary transition-colors"></span>
                  <div className="w-16 h-16 rounded-full bg-surface-container-lowest shadow-md flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-surface-container-lowest border-[2px] border-surface-container flex items-center justify-center">
                      <span className="material-symbols-outlined text-primary text-[26px]">
                        photo_camera
                      </span>
                    </div>
                  </div>
                </button>

                {/* Info button */}
                <button
                  aria-label="Camera guidance"
                  onClick={triggerRearCamera}
                  className="flex flex-col items-center gap-1 text-on-surface-variant hover:text-on-surface active:scale-95 transition-all"
                >
                  <div className="w-11 h-11 rounded-full bg-surface-container flex items-center justify-center">
                    <span className="material-symbols-outlined text-[22px]">
                      camera_rear
                    </span>
                  </div>
                  <span className="text-[10px] font-medium">Rear Cam</span>
                </button>
              </div>
            )}

            {/* Framing Guidance Note */}
            <div className="flex items-center gap-2 max-w-sm text-center px-4">
              <span className="material-symbols-outlined text-outline text-[18px] shrink-0">
                info
              </span>
              <p className="text-xs text-on-surface-variant leading-relaxed text-left">
                Keep waste and surrounding curb markers in clear daylight frame.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
