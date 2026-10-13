"use client";

import React from "react";
import { GoogleMapView } from "./GoogleMapView";
import { Report } from "@/types/report";

interface MapViewPlaceholderProps {
  reports: Report[];
  isLoading?: boolean;
}

/**
 * MapView adapter preserving backward compatibility with prior V0.3 references.
 * Delegates rendering directly to the real GoogleMapView component.
 */
export function MapViewPlaceholder({ reports, isLoading = false }: MapViewPlaceholderProps) {
  return <GoogleMapView reports={reports} isLoading={isLoading} />;
}
