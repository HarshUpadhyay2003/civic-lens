"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  PrivacyConsentModal,
  getStoredConsent,
} from "../PrivacyConsentModal";

interface HeaderProps {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  fallbackHref?: string;
}

export function Header({
  title = "CivicLens",
  subtitle = "Cleanliness Intelligence",
  showBack = false,
  onBack,
  fallbackHref = "/",
}: HeaderProps) {
  const router = useRouter();
  const [isConsentOpen, setIsConsentOpen] = useState(false);
  const [hasAcceptedConsent, setHasAcceptedConsent] = useState(true);

  useEffect(() => {
    const existing = getStoredConsent();
    if (!existing) {
      setHasAcceptedConsent(false);
      setIsConsentOpen(true);
    } else {
      setHasAcceptedConsent(true);
    }
  }, []);

  const handleBackClick = () => {
    if (onBack) {
      onBack();
    } else if (typeof window !== "undefined" && window.history.state && window.history.state.idx > 0) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  };

  return (
    <header className="fixed top-0 w-full z-50 pt-safe bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(24,53,43,0.04)]">
      <div className="h-16 px-4 flex items-center justify-between gap-2 max-w-md mx-auto">
        <div className="flex items-center gap-2 min-w-0">
          {showBack && (
            <button
              aria-label="Go back"
              onClick={handleBackClick}
              className="w-10 h-10 flex items-center justify-center rounded-full text-on-surface hover:bg-surface-variant/40 transition-colors shrink-0 -ml-2"
            >
              <span className="material-symbols-outlined text-[24px]">
                arrow_back
              </span>
            </button>
          )}

          {/* CivicLens Clean Logo Mark */}
          <div className="w-8 h-8 rounded-lg bg-primary text-on-primary flex items-center justify-center font-bold text-sm shrink-0 shadow-sm">
            <span className="material-symbols-outlined text-[20px]">
              photo_camera
            </span>
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1">
              <span className="font-semibold text-on-surface text-base tracking-tight truncate">
                {title}
              </span>
              <span className="text-on-surface-variant text-xs">•</span>
              <span className="text-on-surface text-xs font-medium truncate">
                Clean
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse"></span>
              <span className="font-mono text-[10px] text-on-surface-variant uppercase tracking-wider truncate">
                {subtitle}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white border border-slate-800 font-mono text-[9px] font-bold tracking-wider uppercase whitespace-nowrap shadow-xs">
            TEST PILOT
          </span>
          <button
            type="button"
            onClick={() => setIsConsentOpen(true)}
            aria-label="Privacy notice and guest profile"
            title="Privacy & Reporting Guide"
            className="w-8 h-8 rounded-full bg-primary hover:bg-primary-container text-on-primary flex items-center justify-center shrink-0 transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            <span className="material-symbols-outlined text-[18px]">
              person
            </span>
          </button>
        </div>
      </div>

      <PrivacyConsentModal
        isOpen={isConsentOpen}
        canDismiss={hasAcceptedConsent}
        onClose={() => setIsConsentOpen(false)}
        onAccept={() => {
          setHasAcceptedConsent(true);
          setIsConsentOpen(false);
        }}
      />
    </header>
  );
}
