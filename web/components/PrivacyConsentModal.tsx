"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { getRuntimeConfig } from "@/lib/runtime-config";

export const CONSENT_STORAGE_KEY = "civiclens_consent_v1";
export const CONSENT_NOTICE_VERSION = "v1.0";

export interface StoredConsent {
  version: string;
  acceptedAt: string;
}

export function getStoredConsent(): StoredConsent | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredConsent>;
    if (parsed && typeof parsed.version === "string" && typeof parsed.acceptedAt === "string") {
      return { version: parsed.version, acceptedAt: parsed.acceptedAt };
    }
  } catch {
    // Ignore malformed storage
  }
  return null;
}

export function saveStoredConsent(): StoredConsent {
  const record: StoredConsent = {
    version: CONSENT_NOTICE_VERSION,
    acceptedAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage quota errors
    }
  }
  return record;
}

interface PrivacyConsentModalProps {
  isOpen: boolean;
  onAccept: (consent: StoredConsent) => void;
  onClose?: () => void;
  canDismiss?: boolean;
}

export function PrivacyConsentModal({
  isOpen,
  onAccept,
  onClose,
  canDismiss = false,
}: PrivacyConsentModalProps) {
  const [isGoogleAuthEnabled, setIsGoogleAuthEnabled] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let isMounted = true;
    getRuntimeConfig()
      .then((cfg) => {
        if (isMounted) {
          setIsGoogleAuthEnabled(cfg.enableGoogleAuth);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !canDismiss || !onClose) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, canDismiss, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  const handleAgree = () => {
    const record = saveStoredConsent();
    onAccept(record);
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="civiclens-privacy-modal-title"
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 animate-fadeIn"
    >
      {canDismiss && onClose && (
        <div className="absolute inset-0" onClick={onClose} />
      )}

      <div className="relative z-10 w-full max-w-md bg-surface rounded-t-3xl sm:rounded-3xl shadow-2xl border border-surface-container-high flex flex-col max-h-[90dvh] overflow-hidden animate-slideUp">
        {/* Header */}
        <div className="px-5 pt-5 pb-4 bg-primary/5 border-b border-surface-container flex items-start justify-between gap-3 shrink-0">
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 self-start px-2.5 py-0.5 rounded-full bg-slate-900 text-white border border-slate-800 font-mono text-[10px] font-bold uppercase tracking-wider shadow-xs">
              <span className="material-symbols-outlined text-[13px]">verified_user</span>
              <span>18+ ONLY · TEST PILOT</span>
            </div>
            <h2
              id="civiclens-privacy-modal-title"
              className="text-base font-bold text-on-surface leading-snug"
            >
              Welcome to CivicLens · Privacy &amp; Reporting Guide
            </h2>
          </div>

          {canDismiss && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close privacy notice"
              className="w-8 h-8 rounded-full bg-surface-container-lowest hover:bg-surface-container text-on-surface flex items-center justify-center shrink-0 border border-surface-container transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="p-5 flex flex-col gap-4 overflow-y-auto min-h-0 flex-1">
          {/* Block 1 — What We Collect & How It Is Used */}
          <section className="rounded-2xl p-4 bg-surface-container-lowest border border-surface-container flex flex-col gap-2.5 shadow-xs">
            <div className="flex items-center gap-2 text-primary">
              <span className="material-symbols-outlined text-[18px]">photo_camera</span>
              <h3 className="text-xs font-bold uppercase tracking-wider font-mono">
                What We Collect &amp; How It Is Used
              </h3>
            </div>
            <ul className="flex flex-col gap-2 text-xs text-on-surface-variant leading-relaxed">
              <li>
                <strong className="text-on-surface font-semibold">Live Photo Evidence:</strong>{" "}
                Captured via camera to verify the sanitation issue and train future on-device civic detection models.
              </li>
              <li>
                <strong className="text-on-surface font-semibold">Storage &amp; Privacy Rule:</strong>{" "}
                Stored in private cloud storage.{" "}
                <strong className="text-on-surface font-semibold">
                  Do not capture faces, vehicle number plates, or private home interiors.
                </strong>
              </li>
              <li>
                <strong className="text-on-surface font-semibold">Verified GPS (≤ 50m) &amp; Timestamp:</strong>{" "}
                Used solely to route reports to the relevant municipal zone. Public maps and feeds show only a generalized neighborhood area—never your exact coordinates.
              </li>
            </ul>
          </section>

          {/* Block 2 — Legal & Safety Disclaimers */}
          <section className="rounded-2xl p-4 bg-surface-container-low border border-surface-container flex flex-col gap-2.5">
            <div className="flex items-center gap-2 text-primary">
              <span className="material-symbols-outlined text-[18px]">gavel</span>
              <h3 className="text-xs font-bold uppercase tracking-wider font-mono">
                Legal &amp; Safety Disclaimers
              </h3>
            </div>
            <ul className="flex flex-col gap-2 text-xs text-on-surface-variant leading-relaxed">
              <li>
                <strong className="text-on-surface font-semibold">Eligibility &amp; Restricted Zones:</strong>{" "}
                By continuing, you confirm you are{" "}
                <strong className="text-on-surface font-semibold">18 years or older</strong> and will{" "}
                <strong className="text-on-surface font-semibold">not</strong> photograph restricted defense, military, or government security installations.
              </li>
              <li>
                <strong className="text-on-surface font-semibold">Pilot Notice &amp; Rights:</strong>{" "}
                CivicLens is an independent civic-tech demonstration pilot; official cleanup timelines depend on local municipal authorities. To request report deletion or withdraw consent, contact{" "}
                <a
                  href="mailto:civiclens.support@gmail.com"
                  className="text-primary font-semibold underline"
                >
                  civiclens.support@gmail.com
                </a>
                .
              </li>
            </ul>
          </section>
        </div>

        {/* Block 3 — Continue to CivicLens */}
        <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-surface-container bg-surface-container-lowest flex flex-col gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleAgree}
            className="w-full h-12 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container transition-colors shadow-md flex items-center justify-center gap-2 active:scale-[0.99]"
          >
            <span className="material-symbols-outlined text-[18px]">check_circle</span>
            <span>Agree &amp; Continue as Guest</span>
          </button>

          {isGoogleAuthEnabled && (
            <button
              type="button"
              disabled
              className="w-full h-11 rounded-xl bg-surface-container text-on-surface text-xs font-semibold border border-surface-container-high flex items-center justify-center gap-2 opacity-70"
            >
              <span>Continue with Google (Coming Soon)</span>
            </button>
          )}

          <p className="text-[11px] text-on-surface-variant text-center leading-snug">
            Zero-login reporting. Save your <span className="font-mono font-semibold text-on-surface">CLN-XXXXXX</span> tracking code after submitting to check status anytime.
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}
