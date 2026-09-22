"use client";

import React, { useState } from "react";
import { Header } from "../navigation/Header";
import { BottomNav } from "../navigation/BottomNav";
import { Report } from "@/types/report";

interface MapViewPlaceholderProps {
  reports: Report[];
}

export function MapViewPlaceholder({ reports }: MapViewPlaceholderProps) {
  const [selectedReport, setSelectedReport] = useState<Report | null>(
    reports[0] || null
  );

  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Header title="Cleanliness Map" subtitle="Sector 12 Spatial View" />

      <main className="flex-1 flex flex-col relative w-full pt-16 pb-24 bg-surface max-w-md mx-auto overflow-hidden">
        {/* Provider-independent Map Container */}
        <div className="relative w-full h-[calc(100vh-10rem)] bg-surface-variant overflow-hidden flex flex-col justify-between p-4">
          {/* Simulated Spatial Map Grid & Background */}
          <div
            className="absolute inset-0 w-full h-full bg-cover bg-center opacity-85"
            style={{
              backgroundImage: `url('https://lh3.googleusercontent.com/aida/AEtjO1Wzmoz_gSD68PPuxtq6Vs8LuL2-OboUfKweC029Kswx2CU3lBv8ZKR5XRgyoa-5GFLWUQq4g5-9B0U-0FD7BjTaE3HfLnygv3T7yEMXVMc4tbFZnA6il8pp2XUcooXXqqe2JKr7ODnIIGHxkAm6P2I-GgprmTk1RBlGVBLLvWl5hZ6kp8CE2JI4jH65XpOLxWVdI7p65Kad0_b4BYIWG1XhM20VUtK0erVELKAzfmxmFwDN6q54huzoGw')`,
            }}
          ></div>

          {/* Top Filter Chips */}
          <div className="relative z-20 flex items-center gap-2 overflow-x-auto pb-2">
            <button className="px-3 py-1.5 rounded-full bg-primary text-on-primary text-xs font-semibold shadow-sm shrink-0 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">
                layers
              </span>
              <span>All Sector 12</span>
            </button>
            <button className="px-3 py-1.5 rounded-full bg-surface-container-lowest/90 backdrop-blur-md text-on-surface text-xs font-medium shadow-sm shrink-0 border border-surface-container">
              Active ({reports.length})
            </button>
            <button className="px-3 py-1.5 rounded-full bg-surface-container-lowest/90 backdrop-blur-md text-on-surface text-xs font-medium shadow-sm shrink-0 border border-surface-container">
              Awaiting Review
            </button>
          </div>

          {/* Incident Marker Pins */}
          <div className="relative z-20 flex-1 flex items-center justify-center">
            {reports.map((rep, idx) => (
              <button
                key={rep.id}
                onClick={() => setSelectedReport(rep)}
                style={{
                  top: idx === 0 ? "40%" : "60%",
                  left: idx === 0 ? "45%" : "65%",
                }}
                className={`absolute transform -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group transition-transform active:scale-95 ${
                  selectedReport?.id === rep.id ? "scale-110 z-30" : "z-20"
                }`}
              >
                <div
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold shadow-md flex items-center gap-1 ${
                    selectedReport?.id === rep.id
                      ? "bg-primary text-on-primary"
                      : "bg-surface-container-lowest text-on-surface"
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]">
                    delete_sweep
                  </span>
                  <span>{rep.categoryLabel}</span>
                </div>
                <div className="w-3 h-3 rotate-45 bg-primary -mt-1 shadow-sm"></div>
              </button>
            ))}
          </div>

          {/* Bottom Sheet Card */}
          {selectedReport && (
            <div className="relative z-30 w-full bg-surface-container-lowest rounded-2xl p-4 shadow-xl border border-surface-container-high flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col min-w-0">
                  <span className="text-xs text-secondary font-semibold uppercase tracking-wider">
                    Incident Marker #{selectedReport.id}
                  </span>
                  <h3 className="text-base font-bold text-on-surface truncate">
                    {selectedReport.categoryLabel}
                  </h3>
                  <span className="text-xs text-on-surface-variant truncate">
                    {selectedReport.locationName}
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-surface-container text-primary font-mono text-[10px] font-semibold shrink-0">
                  {selectedReport.status}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-on-surface-variant pt-2 border-t border-surface-container">
                <span className="font-mono text-[10px]">
                  GPS: {selectedReport.latitude.toFixed(4)}° N,{" "}
                  {selectedReport.longitude.toFixed(4)}° E
                </span>
                <span className="font-mono text-[10px]">
                  {selectedReport.groupedCount || 1} report grouped
                </span>
              </div>
            </div>
          )}
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
