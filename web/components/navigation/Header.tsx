"use client";

import React from "react";
import { useRouter } from "next/navigation";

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

        <div className="flex items-center gap-1 shrink-0">
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-on-primary text-[18px]">
              person
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
