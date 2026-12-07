"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import Link from "next/link";
import { Header } from "../navigation/Header";
import { BottomNav } from "../navigation/BottomNav";
import { Report } from "@/types/report";
import { formatTimestamp, getReportDisplayId, getReportLocationLabel } from "@/lib/format-utils";
import { openExternalMap } from "@/lib/map-utils";
import {
  loadGoogleMapsScript,
  onGoogleMapsAuthFailure,
  isValidCoordinate,
  GoogleMapsLoadStatus,
} from "@/lib/google-maps-loader";
import { getRuntimeConfig } from "@/lib/runtime-config";
import { isTestReport } from "@/lib/gps-test-store";
import { getStatusConfig, STATUS_CONFIG, StandardReportStatus } from "@/lib/status-utils";
import {
  CommunityFilterState,
  DEFAULT_COMMUNITY_FILTERS,
  getSavedCommunityFilters,
  saveCommunityFilters,
  applyCommunityFilters,
} from "@/lib/filter-utils";
import { FilterDrawer } from "../reports/FilterDrawer";

export type MapFilterType = "all" | "mapped";

interface MarkerEntry {
  marker: google.maps.marker.AdvancedMarkerElement | google.maps.Marker;
  setSelected: (selected: boolean) => void;
  cleanup: () => void;
}

interface VisualPosition {
  lat: number;
  lng: number;
}

/**
 * Calculates visual display positions for reports, applying a tiny deterministic
 * visual spiral/fan offset (~12-16m) if multiple pins fall within ~15m of each other.
 * This guarantees all pins remain distinctly visible and clickable without stacking.
 */
function computeVisualPositions(reports: Report[]): Map<string, VisualPosition> {
  const positions = new Map<string, VisualPosition>();
  if (reports.length === 0) return positions;

  const plottable = reports.filter(
    (r) =>
      r.latitude !== null &&
      r.longitude !== null &&
      isValidCoordinate(r.latitude, r.longitude)
  );

  const THRESHOLD_METERS = 15;
  const visited = new Set<string>();
  const clusters: Report[][] = [];

  const getDistanceMeters = (lat1: number, lng1: number, lat2: number, lng2: number) => {
    const dLat = (lat2 - lat1) * 111320;
    const avgLatRad = ((lat1 + lat2) / 2) * (Math.PI / 180);
    const dLng = (lng2 - lng1) * 111320 * Math.cos(avgLatRad);
    return Math.sqrt(dLat * dLat + dLng * dLng);
  };

  const sortedReports = [...plottable].sort((a, b) => a.id.localeCompare(b.id));

  for (let i = 0; i < sortedReports.length; i++) {
    const rep = sortedReports[i];
    if (visited.has(rep.id)) continue;

    const cluster: Report[] = [rep];
    visited.add(rep.id);

    for (let j = i + 1; j < sortedReports.length; j++) {
      const other = sortedReports[j];
      if (visited.has(other.id)) continue;

      const isClose = cluster.some(
        (c) =>
          getDistanceMeters(c.latitude!, c.longitude!, other.latitude!, other.longitude!) <
          THRESHOLD_METERS
      );
      if (isClose) {
        cluster.push(other);
        visited.add(other.id);
      }
    }
    clusters.push(cluster);
  }

  for (const cluster of clusters) {
    if (cluster.length === 1) {
      const rep = cluster[0];
      positions.set(rep.id, { lat: rep.latitude!, lng: rep.longitude! });
      continue;
    }

    cluster.sort((a, b) => a.id.localeCompare(b.id));
    const baseLat = cluster.reduce((sum, r) => sum + r.latitude!, 0) / cluster.length;
    const baseLng = cluster.reduce((sum, r) => sum + r.longitude!, 0) / cluster.length;
    const cosBaseLat = Math.cos(baseLat * (Math.PI / 180));
    const count = cluster.length;
    const baseRadiusMeters = 14;

    cluster.forEach((rep, index) => {
      let angleRad: number;
      let radiusM: number;

      if (count <= 6) {
        angleRad = (2 * Math.PI * index) / count - Math.PI / 2;
        radiusM = baseRadiusMeters;
      } else {
        angleRad = index * 2.39996; // Golden angle (~137.5 deg)
        radiusM = 10 + index * 2.5;
      }

      const dLat = (radiusM * Math.sin(angleRad)) / 111320;
      const dLng = (radiusM * Math.cos(angleRad)) / (111320 * Math.max(Math.abs(cosBaseLat), 0.01));

      positions.set(rep.id, {
        lat: Number((baseLat + dLat).toFixed(6)),
        lng: Number((baseLng + dLng).toFixed(6)),
      });
    });
  }

  return positions;
}

function getSvgPin(status?: string | null, isSelected: boolean = false): string {
  const statusCfg = getStatusConfig(status);
  const pinColor = statusCfg.hexColor;
  const scale = isSelected ? 34 : 28;
  const height = scale + 10;
  const strokeColor = isSelected ? "#ffffff" : "#f1f5f9";
  const strokeWidth = isSelected ? "3.5" : "2";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${scale}" height="${height}" viewBox="0 0 36 46">
    <path fill="${pinColor}" stroke="${strokeColor}" stroke-width="${strokeWidth}" d="M18 0C8.06 0 0 8.06 0 18c0 13.5 18 28 18 28s18-14.5 18-28c0-9.94-8.06-18-18-18z"/>
    <circle cx="18" cy="18" r="7" fill="#ffffff"/>
    <circle cx="18" cy="18" r="4" fill="${pinColor}"/>
  </svg>`;
}

interface GoogleMapViewProps {
  reports: Report[];
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  userCoords?: { latitude: number | null; longitude: number | null } | null;
}

export function GoogleMapView({
  reports,
  isLoading = false,
  error = null,
  onRetry,
  userCoords,
}: GoogleMapViewProps) {
  const [loadStatus, setLoadStatus] = useState<GoogleMapsLoadStatus | "LOADING">("LOADING");
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  // Community filter drawer & shared filters
  const [filters, setFilters] = useState<CommunityFilterState>(getSavedCommunityFilters);
  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(false);

  const handleApplyFilters = (newFilters: CommunityFilterState) => {
    setFilters(newFilters);
    saveCommunityFilters(newFilters);
  };

  // Geolocation control state
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locateFeedback, setLocateFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<Map<string, MarkerEntry>>(new Map());
  const markerJustClickedRef = useRef<boolean>(false);
  const markerClickTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const hasFittedInitialBoundsRef = useRef<boolean>(false);
  const lastPlottedSignatureRef = useRef<string>("");

  // Apply agreed community filters to reports
  const { filteredReports: communityFiltered, activeFilterCount } = useMemo(() => {
    return applyCommunityFilters(reports, filters, userCoords);
  }, [reports, filters, userCoords]);

  // Filter reports with mathematically valid coordinates (-90 to 90, -180 to 180)
  const validReports = useMemo(() => {
    return communityFiltered.filter(
      (r) =>
        isValidCoordinate(r.latitude, r.longitude) &&
        r.latitude !== null &&
        r.longitude !== null
    );
  }, [communityFiltered]);

  // Reports without plottable coordinates
  const unmappedReports = useMemo(() => {
    return communityFiltered.filter(
      (r) =>
        !isValidCoordinate(r.latitude, r.longitude) ||
        r.latitude === null ||
        r.longitude === null
    );
  }, [communityFiltered]);

  // Plottable reports
  const displayedPlottableReports = useMemo(() => {
    return validReports;
  }, [validReports]);

  // Memoized visual positions with spiral/fan offset for any pins within ~15m
  const visualPositions = useMemo(() => {
    return computeVisualPositions(displayedPlottableReports);
  }, [displayedPlottableReports]);

  // Stable signature for report markers: prevents mobile marker recreation on GPS jitter
  const plottableSignature = useMemo(() => {
    return displayedPlottableReports
      .map((r) => {
        const pos = visualPositions.get(r.id);
        const lat = pos ? pos.lat : r.latitude;
        const lng = pos ? pos.lng : r.longitude;
        return `${r.id}:${r.status}:${lat}:${lng}`;
      })
      .sort()
      .join("|");
  }, [displayedPlottableReports, visualPositions]);

  // Determine currently selected report
  const selectedReport = useMemo(() => {
    if (selectedReportId) {
      const found = reports.find((r) => r.id === selectedReportId);
      if (found) return found;
    }
    return null;
  }, [selectedReportId, reports]);

  // Load Google Maps SDK
  useEffect(() => {
    let isMounted = true;

    const unsubscribeAuth = onGoogleMapsAuthFailure(() => {
      if (isMounted) {
        setLoadStatus("AUTH_FAILURE");
      }
    });

    getRuntimeConfig()
      .then((cfg) => loadGoogleMapsScript(cfg.googleMapsApiKey))
      .then((status) => {
        if (isMounted) {
          setLoadStatus(status);
        }
      })
      .catch(() => {
        if (isMounted) {
          setLoadStatus("LOAD_ERROR");
        }
      });

    return () => {
      isMounted = false;
      unsubscribeAuth();
    };
  }, []);

  // Update markers incrementally without destroying and recreating them on every render
  const updateMarkersAndBounds = useCallback(() => {
    const map = mapInstanceRef.current;
    if (!map || typeof window === "undefined" || !window.google?.maps) return;

    if (displayedPlottableReports.length === 0) {
      // Remove all existing markers when filter results are empty
      markersRef.current.forEach(({ cleanup }) => {
        cleanup();
      });
      markersRef.current.clear();

      if (!hasFittedInitialBoundsRef.current) {
        map.setCenter({ lat: 23.2156, lng: 72.6369 });
        map.setZoom(11);
        hasFittedInitialBoundsRef.current = true;
      }
      return;
    }

    const activeIds = new Set(displayedPlottableReports.map((r) => r.id));

    // 1. Remove markers no longer in filtered/plottable reports
    markersRef.current.forEach(({ cleanup }, id) => {
      if (!activeIds.has(id)) {
        cleanup();
        markersRef.current.delete(id);
      }
    });

    const bounds = new google.maps.LatLngBounds();
    let hasNewMarker = false;

    // 2. Add only new markers (or preserve existing without recreation)
    displayedPlottableReports.forEach((rep) => {
      const pos = visualPositions.get(rep.id) || {
        lat: rep.latitude!,
        lng: rep.longitude!,
      };
      const lat = pos.lat;
      const lng = pos.lng;
      bounds.extend({ lat, lng });

      if (markersRef.current.has(rep.id)) {
        // Marker already exists on map; keep mounted to prevent mobile flickering
        return;
      }

      hasNewMarker = true;
      const isSelected = selectedReportId === rep.id;
      const displayId = getReportDisplayId(rep);

      // Use modern AdvancedMarkerElement with addEventListener('gmp-click')
      if (window.google?.maps?.marker?.AdvancedMarkerElement) {
        const pinContainer = document.createElement("div");
        pinContainer.style.cursor = "pointer";
        pinContainer.style.display = "flex";
        pinContainer.style.alignItems = "center";
        pinContainer.style.justifyContent = "center";
        pinContainer.innerHTML = getSvgPin(rep.status, isSelected);

        const advancedMarker = new google.maps.marker.AdvancedMarkerElement({
          map,
          position: { lat, lng },
          title: `${rep.categoryLabel} (${displayId})`,
          content: pinContainer,
          zIndex: isSelected ? 100 : 10,
          gmpClickable: true,
        });

        const handleMarkerClick = (e?: unknown) => {
          if (e && typeof (e as { stopPropagation?: unknown }).stopPropagation === "function") {
            (e as { stopPropagation: () => void }).stopPropagation();
          }
          markerJustClickedRef.current = true;
          if (markerClickTimeoutRef.current) {
            clearTimeout(markerClickTimeoutRef.current);
          }
          markerClickTimeoutRef.current = setTimeout(() => {
            markerJustClickedRef.current = false;
          }, 400);

          setSelectedReportId(rep.id);
          map.panTo({ lat, lng });
        };

        advancedMarker.addEventListener("gmp-click", handleMarkerClick);
        pinContainer.addEventListener("click", handleMarkerClick);

        const setSelected = (selected: boolean) => {
          pinContainer.innerHTML = getSvgPin(rep.status, selected);
          advancedMarker.zIndex = selected ? 100 : 10;
        };

        const cleanup = () => {
          advancedMarker.removeEventListener("gmp-click", handleMarkerClick);
          pinContainer.removeEventListener("click", handleMarkerClick);
          if (window.google?.maps?.event) {
            google.maps.event.clearInstanceListeners(advancedMarker);
          }
          advancedMarker.map = null;
        };

        markersRef.current.set(rep.id, { marker: advancedMarker, setSelected, cleanup });
      } else {
        const scale = isSelected ? 34 : 28;
        const height = scale + 10;
        const legacyMarker = new google.maps.Marker({
          position: { lat, lng },
          map,
          title: `${rep.categoryLabel} (${displayId})`,
          zIndex: isSelected ? 100 : 10,
          icon: {
            url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(getSvgPin(rep.status, isSelected))}`,
            scaledSize: new google.maps.Size(scale, height),
            anchor: new google.maps.Point(scale / 2, height),
          },
        });

        const handleLegacyClick = () => {
          markerJustClickedRef.current = true;
          if (markerClickTimeoutRef.current) {
            clearTimeout(markerClickTimeoutRef.current);
          }
          markerClickTimeoutRef.current = setTimeout(() => {
            markerJustClickedRef.current = false;
          }, 400);

          setSelectedReportId(rep.id);
          map.panTo({ lat, lng });
        };

        const legacyListener = legacyMarker.addListener("click", handleLegacyClick);

        const setSelected = (selected: boolean) => {
          const currentScale = selected ? 34 : 28;
          const currentHeight = currentScale + 10;
          if (typeof legacyMarker.setZIndex === "function") {
            legacyMarker.setZIndex(selected ? 100 : 10);
          }
          legacyMarker.setIcon({
            url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(getSvgPin(rep.status, selected))}`,
            scaledSize: new google.maps.Size(currentScale, currentHeight),
            anchor: new google.maps.Point(currentScale / 2, currentHeight),
          });
        };

        const cleanup = () => {
          if (legacyListener && typeof legacyListener.remove === "function") {
            legacyListener.remove();
          }
          if (window.google?.maps?.event) {
            google.maps.event.clearInstanceListeners(legacyMarker);
          }
          legacyMarker.setMap(null);
        };

        markersRef.current.set(rep.id, { marker: legacyMarker, setSelected, cleanup });
      }
    });

    // Fit map bounds only on initial mount or when the set of plotted reports changes
    const signatureChanged = lastPlottedSignatureRef.current !== plottableSignature;
    if (!hasFittedInitialBoundsRef.current || (hasNewMarker && signatureChanged)) {
      lastPlottedSignatureRef.current = plottableSignature;
      hasFittedInitialBoundsRef.current = true;

      if (displayedPlottableReports.length === 1) {
        const singleRep = displayedPlottableReports[0];
        const singlePos = visualPositions.get(singleRep.id) || {
          lat: singleRep.latitude!,
          lng: singleRep.longitude!,
        };
        map.setCenter({
          lat: singlePos.lat,
          lng: singlePos.lng,
        });
        map.setZoom(16);
      } else if (!bounds.isEmpty()) {
        map.fitBounds(bounds, {
          top: 60,
          right: 40,
          bottom: 140,
          left: 40,
        });
      }
    }
  }, [displayedPlottableReports, visualPositions, plottableSignature]);

  // Update marker visual styles and zIndex when selectedReportId changes without recreating markers or resetting bounds
  useEffect(() => {
    markersRef.current.forEach((entry, id) => {
      entry.setSelected(id === selectedReportId);
    });
  }, [selectedReportId]);

  // Initialize Google Maps instance when SDK is READY
  useEffect(() => {
    if (loadStatus !== "READY" || !mapContainerRef.current) return;
    if (typeof window === "undefined" || !window.google?.maps?.Map) return;

    if (!mapInstanceRef.current) {
      mapInstanceRef.current = new google.maps.Map(mapContainerRef.current, {
        center: { lat: 23.2156, lng: 72.6369 },
        zoom: 12,
        mapId: "DEMO_MAP_ID",
        gestureHandling: "greedy",
        mapTypeId: "roadmap",
        disableDefaultUI: false,
        zoomControl: true,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
      });

      // Deselect report when tapping the map canvas (ignored if a marker was clicked)
      mapInstanceRef.current.addListener("click", () => {
        if (markerJustClickedRef.current) return;
        setSelectedReportId(null);
      });
    }

    updateMarkersAndBounds();
  }, [loadStatus, updateMarkersAndBounds]);

  // Clean up markers and instance listeners on unmount
  useEffect(() => {
    const markers = markersRef.current;
    return () => {
      if (markerClickTimeoutRef.current) {
        clearTimeout(markerClickTimeoutRef.current);
      }
      markers.forEach(({ cleanup }) => {
        cleanup();
      });
      markers.clear();
      if (mapInstanceRef.current && window.google?.maps?.event) {
        google.maps.event.clearInstanceListeners(mapInstanceRef.current);
      }
      mapInstanceRef.current = null;
    };
  }, []);

  // Ensure map resizes smoothly when bottom sheet, layout, or window updates
  useEffect(() => {
    if (mapInstanceRef.current && window.google?.maps?.event) {
      google.maps.event.trigger(mapInstanceRef.current, "resize");
    }
  }, [selectedReportId]);

  // Handle window / orientation resize
  useEffect(() => {
    const handleWindowResize = () => {
      if (mapInstanceRef.current && window.google?.maps?.event) {
        google.maps.event.trigger(mapInstanceRef.current, "resize");
      }
    };
    window.addEventListener("resize", handleWindowResize);
    return () => {
      window.removeEventListener("resize", handleWindowResize);
    };
  }, []);

  // Lock body & document scrolling on the map page so touch gestures solely control the map
  useEffect(() => {
    const originalBodyOverflow = document.body.style.overflow;
    const originalBodyTouchAction = document.body.style.touchAction;
    const originalHtmlOverflow = document.documentElement.style.overflow;
    const originalHtmlTouchAction = document.documentElement.style.touchAction;

    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";
    document.documentElement.style.overflow = "hidden";
    document.documentElement.style.touchAction = "none";

    return () => {
      document.body.style.overflow = originalBodyOverflow;
      document.body.style.touchAction = originalBodyTouchAction;
      document.documentElement.style.overflow = originalHtmlOverflow;
      document.documentElement.style.touchAction = originalHtmlTouchAction;
    };
  }, []);

  // Locate Me action handler (only requests geolocation on explicit user click)
  const handleLocateMe = () => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setLocateFeedback({
        message: "Geolocation is not supported by your device or browser.",
        isError: true,
      });
      return;
    }

    setIsLocating(true);
    setLocateFeedback(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const map = mapInstanceRef.current;
        if (map) {
          map.panTo({ lat, lng });
          map.setZoom(16);
          if (window.google?.maps?.event) {
            google.maps.event.trigger(map, "resize");
          }
        }
        setLocateFeedback({
          message: `Centered on your location (±${Math.round(pos.coords.accuracy)}m)`,
          isError: false,
        });
        setTimeout(() => setLocateFeedback(null), 3500);
      },
      (err) => {
        setIsLocating(false);
        let msg = "Could not determine your location.";
        if (err.code === err.PERMISSION_DENIED) {
          msg = "Location permission was denied. Enable permission in browser settings.";
        } else if (err.code === err.TIMEOUT) {
          msg = "Location request timed out. Please try again.";
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          msg = "Location information is unavailable on your device.";
        }
        setLocateFeedback({ message: msg, isError: true });
        setTimeout(() => setLocateFeedback(null), 4500);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const hasLocation =
    selectedReport?.latitude != null && selectedReport?.longitude != null;

  return (
    <div className="relative w-full h-[100dvh] bg-surface overflow-hidden touch-none select-none overscroll-none">
      <Header title="Cleanliness Map" subtitle="Spatial View" showBack fallbackHref="/" />

      {/* Main Viewport Container: Fills 100% of the available space between fixed Header and fixed BottomNav */}
      <main className="fixed inset-x-0 map-viewport overflow-hidden bg-surface touch-none overscroll-none">
        {/* Real Google Map Canvas: Fills 100% of the main viewport */}
        <div
          ref={mapContainerRef}
          className={`absolute inset-0 w-full h-full touch-none overscroll-none transition-opacity duration-300 ${
            loadStatus === "READY" ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
          aria-label="Google Maps Cleanliness View"
        />

        {/* Map Loading State */}
        {(isLoading || loadStatus === "LOADING") && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface-container-low/80 backdrop-blur-xs z-30 p-6 text-center">
            <div className="w-9 h-9 border-3 border-primary/20 border-t-primary rounded-full animate-spin mb-2.5"></div>
            <span className="text-sm font-semibold text-on-surface">Loading spatial map…</span>
            <span className="text-xs text-on-surface-variant mt-0.5">Connecting to Google Maps API</span>
          </div>
        )}

        {/* Top Controls Overlay: Filter Drawer Trigger & Quick Info */}
        <div className="absolute top-3 left-3 sm:left-4 z-20 pointer-events-auto flex items-center gap-2">
          {/* Filter Drawer Trigger */}
          <button
            type="button"
            onClick={() => setIsFilterOpen(true)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold shadow-md shrink-0 flex items-center gap-1.5 min-h-[36px] transition-all cursor-pointer ${
              activeFilterCount > 0
                ? "bg-primary text-on-primary ring-1 ring-primary/20"
                : "bg-surface-container-lowest/95 backdrop-blur-md text-on-surface border border-surface-container hover:bg-surface-container-low"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">filter_list</span>
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-surface-container-lowest text-primary text-[10px] font-bold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Mapped Count Chip */}
          <div className="px-3 py-1.5 rounded-full bg-surface-container-lowest/95 backdrop-blur-md text-on-surface border border-surface-container text-xs font-semibold flex items-center gap-1.5 min-h-[36px] shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
            <span>{validReports.length} plottable</span>
          </div>
        </div>

        {/* Floating Compact Status Legend (Top Left underneath filter chips) */}
        <div className="absolute top-14 left-3 sm:left-4 z-20 pointer-events-auto bg-surface-container-lowest/95 backdrop-blur-md p-2 rounded-xl shadow-md border border-surface-container-high flex flex-col gap-1 text-[10px] font-medium text-on-surface max-w-[150px]">
          <span className="font-mono text-[9px] uppercase tracking-wider text-on-surface-variant font-bold pb-0.5 border-b border-surface-container/60">
            Status Legend
          </span>
          {(["REPORTED", "UNDER_REVIEW", "IN_PROGRESS", "RESOLVED"] as StandardReportStatus[]).map((st) => {
            const cfg = STATUS_CONFIG[st];
            return (
              <div key={st} className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full shrink-0 ${cfg.dotColor}`}></span>
                <span className="truncate">{cfg.label}</span>
              </div>
            );
          })}
        </div>

        {/* Floating Current-Location Button: Positioned Top-Right, cleanly separated from filter chips */}
        {loadStatus === "READY" && (
          <div className="absolute right-3 sm:right-4 top-3 z-20 pointer-events-auto">
            <button
              type="button"
              onClick={handleLocateMe}
              disabled={isLocating}
              aria-label="Locate my position on map"
              title="Center map on current location"
              className="w-10 h-10 rounded-full bg-surface-container-lowest/95 backdrop-blur-sm text-primary hover:bg-surface-container-high shadow-md border border-surface-container-high flex items-center justify-center transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              {isLocating ? (
                <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
              ) : (
                <span className="material-symbols-outlined text-[20px]">my_location</span>
              )}
            </button>
          </div>
        )}

        {/* Sub-banner for unmapped reports when filter matched reports lack coordinates */}
        {unmappedReports.length > 0 && validReports.length > 0 && (
          <div className="absolute top-14 left-3 sm:left-4 z-20 pointer-events-auto max-w-[calc(100%-4.5rem)] sm:max-w-xs">
            <div className="px-3 py-1.5 rounded-xl bg-surface-container-lowest/95 backdrop-blur-sm border border-surface-container flex items-center justify-between text-[11px] text-on-surface-variant shadow-xs animate-fadeIn">
              <span className="flex items-center gap-1.5 truncate">
                <span className="material-symbols-outlined text-[15px] text-secondary shrink-0">
                  info
                </span>
                <span className="truncate">
                  {unmappedReports.length} report{unmappedReports.length > 1 ? "s" : ""} lack GPS
                </span>
              </span>
              <Link
                href="/reports"
                className="text-primary font-semibold hover:underline shrink-0 ml-2 inline-flex items-center gap-0.5"
              >
                <span>View list</span>
                <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
              </Link>
            </div>
          </div>
        )}

        {/* Locate Me Feedback Toast Banner */}
        {locateFeedback && (
          <div
            role="status"
            aria-live="polite"
            className={`absolute top-14 left-3 right-3 sm:left-auto sm:right-4 sm:w-80 z-30 pointer-events-auto text-xs font-medium px-3.5 py-2.5 rounded-xl shadow-lg flex items-center justify-between gap-2 border transition-all ${
              locateFeedback.isError
                ? "bg-error-container text-on-error-container border-error/30"
                : "bg-surface-container-lowest/95 text-on-surface border-surface-container-high backdrop-blur-sm"
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`material-symbols-outlined text-[16px] shrink-0 ${
                  locateFeedback.isError ? "text-error" : "text-primary"
                }`}
              >
                {locateFeedback.isError ? "error_outline" : "near_me"}
              </span>
              <span className="truncate">{locateFeedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setLocateFeedback(null)}
              aria-label="Dismiss feedback"
              className="p-1 hover:bg-surface-variant/40 rounded-md transition-colors shrink-0"
            >
              <span className="material-symbols-outlined text-[14px]">close</span>
            </button>
          </div>
        )}

        {/* RESTORED COMPACT, CENTERED EMPTY-STATE CARD: Vertically stacked, readable, no truncation */}
        {!isLoading && !error && reports.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center p-4 z-20 pointer-events-none">
            <div className="bg-surface-container-lowest/95 backdrop-blur-md rounded-2xl p-5 text-center shadow-lg border border-surface-container-high w-full max-w-[280px] sm:max-w-xs flex flex-col items-center gap-2 pointer-events-auto">
              <span className="material-symbols-outlined text-outline text-[36px]">
                map
              </span>
              <h2 className="text-sm font-semibold text-on-surface">
                No reports in this view yet
              </h2>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Cleanliness reports submitted in this area will appear here.
              </p>
              <Link
                href="/report"
                className="mt-1 px-4 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors inline-flex items-center gap-1.5 shadow-sm active:scale-[0.98] min-h-[40px]"
              >
                <span className="material-symbols-outlined text-[16px]">photo_camera</span>
                <span>Report an issue</span>
              </Link>
            </div>
          </div>
        )}

        {/* NO PLOTTABLE COORDINATES: Compact, centered card */}
        {!isLoading &&
          !error &&
          reports.length > 0 &&
          validReports.length === 0 &&
          loadStatus === "READY" && (
            <div className="absolute inset-0 flex items-center justify-center p-4 z-20 pointer-events-none">
              <div className="bg-surface-container-lowest/95 backdrop-blur-md rounded-2xl p-5 text-center shadow-lg border border-surface-container-high w-full max-w-[280px] sm:max-w-xs flex flex-col items-center gap-2 pointer-events-auto">
                <span className="material-symbols-outlined text-outline text-[36px]">
                  location_off
                </span>
                <h2 className="text-sm font-semibold text-on-surface">
                  No matching plottable reports
                </h2>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  No reports with valid GPS coordinates matched your active filters.
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => handleApplyFilters(DEFAULT_COMMUNITY_FILTERS)}
                    className="px-3 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors shadow-xs"
                  >
                    Reset filters
                  </button>
                  <Link
                    href="/reports"
                    className="px-3 py-2 rounded-xl bg-surface-container text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors"
                  >
                    View list
                  </Link>
                </div>
              </div>
            </div>
          )}

        {/* RETRYABLE ERROR STATE: Compact, centered card */}
        {error && !isLoading && (
          <div className="absolute inset-0 flex items-center justify-center p-4 z-20 pointer-events-none">
            <div className="bg-surface-container-lowest/95 backdrop-blur-md rounded-2xl p-5 text-center shadow-lg border border-error/30 w-full max-w-[280px] sm:max-w-xs flex flex-col items-center gap-2 pointer-events-auto">
              <span className="material-symbols-outlined text-error text-[36px]">
                cloud_off
              </span>
              <h2 className="text-sm font-semibold text-on-surface">
                Unable to load reports
              </h2>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                {error}
              </p>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="mt-1 px-4 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors inline-flex items-center gap-1.5 shadow-sm active:scale-[0.98] min-h-[40px]"
                >
                  <span className="material-symbols-outlined text-[16px]">refresh</span>
                  <span>Retry</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* FALLBACK VIEW: Missing Key, Auth Failure, or Load Error */}
        {loadStatus !== "READY" && loadStatus !== "LOADING" ? (
          <div className="absolute inset-0 flex flex-col justify-center items-center p-4 z-20 pointer-events-auto bg-surface-variant/40">
            <div className="bg-surface-container-lowest/95 backdrop-blur-sm rounded-2xl p-5 text-center shadow-lg border border-surface-container-high max-w-xs flex flex-col items-center gap-2 w-full mb-3">
              <span className="material-symbols-outlined text-secondary text-[32px]">
                explore_off
              </span>
              <span className="text-sm font-semibold text-on-surface">
                Interactive Map Unavailable
              </span>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                {loadStatus === "MISSING_KEY"
                  ? "Google Maps API key is not configured. Accessing reports via direct coordinate viewer."
                  : loadStatus === "AUTH_FAILURE"
                  ? "Maps Demo Key authorization limit reached. Showing real report coordinate list."
                  : "Unable to load map tiles at this time. Showing real report coordinate list."}
              </p>
              <Link
                href="/reports"
                className="mt-1 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors inline-flex items-center gap-1.5 shadow-xs"
              >
                <span className="material-symbols-outlined text-[16px]">view_list</span>
                <span>View reports list ({reports.length})</span>
              </Link>
            </div>

            {/* Scrollable list of genuine reports with OpenStreetMap coordinates */}
            {displayedPlottableReports.length > 0 && (
              <div className="w-full max-w-xs max-h-48 overflow-y-auto flex flex-col gap-2 p-1">
                {displayedPlottableReports.map((r) => (
                  <div
                    key={r.id}
                    onClick={() => setSelectedReportId(r.id)}
                    className={`p-2.5 rounded-xl text-left transition-colors cursor-pointer border flex items-center justify-between gap-2 ${
                      selectedReport?.id === r.id
                        ? "bg-primary-container/20 border-primary"
                        : "bg-surface-container-lowest border-surface-container"
                    }`}
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-bold text-on-surface truncate">
                        {r.categoryLabel}
                      </span>
                      <span className="text-[11px] text-on-surface-variant truncate">
                        {getReportLocationLabel(r)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openExternalMap(r.latitude, r.longitude);
                      }}
                      className="p-1.5 rounded-lg bg-surface-container text-primary hover:bg-surface-container-high"
                      title="Open in OpenStreetMap"
                    >
                      <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {/* Bottom Sheet Card for Selected Report: Positioned at bottom-left on desktop, bottom full-width on mobile */}
        {!error && selectedReport && reports.length > 0 && validReports.length > 0 && (
          <div className="absolute bottom-3 left-3 right-3 sm:left-4 sm:right-auto sm:w-96 z-30 pointer-events-auto bg-surface-container-lowest/95 backdrop-blur-md rounded-2xl p-3.5 shadow-xl border border-surface-container-high flex flex-col gap-2.5 animate-fadeIn">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs text-secondary font-semibold uppercase tracking-wider">
                    Report #{getReportDisplayId(selectedReport)}
                  </span>
                  <div className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold flex items-center gap-1 ${getStatusConfig(selectedReport.status).badgeClass}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${getStatusConfig(selectedReport.status).dotColor}`}></span>
                    <span>{getStatusConfig(selectedReport.status).label}</span>
                  </div>
                  {isTestReport(selectedReport) && (
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold tracking-wider uppercase bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                      TEST DATA
                    </span>
                  )}
                </div>
                <h3 className="text-sm font-bold text-on-surface truncate mt-0.5">
                  {selectedReport.categoryLabel}
                </h3>
                <span className="text-xs text-on-surface-variant truncate">
                  {getReportLocationLabel(selectedReport)}
                </span>
                <span className="font-mono text-[10px] text-on-surface-variant mt-0.5">
                  {formatTimestamp(selectedReport.capturedAt)}
                </span>
              </div>

              <div className="flex items-start gap-1.5 shrink-0">
                {/* Report Image Thumbnail if available */}
                {selectedReport.image &&
                (selectedReport.image.startsWith("data:") ||
                  selectedReport.image.startsWith("http")) ? (
                  <img
                    src={selectedReport.image}
                    alt={selectedReport.categoryLabel}
                    className="w-13 h-13 rounded-xl object-cover shrink-0 border border-surface-container-high shadow-xs bg-surface-variant"
                  />
                ) : null}

                {/* Dismiss selection button */}
                <button
                  type="button"
                  onClick={() => setSelectedReportId(null)}
                  aria-label="Close report card"
                  className="p-1 rounded-full text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>
            </div>

            {/* Navigation & Details Action Button */}
            <div className="pt-2 border-t border-surface-container flex items-center justify-between gap-2">
              <span className="text-[11px] text-on-surface-variant flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px] text-emerald-600">verified</span>
                <span>Verified GPS location</span>
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <Link
                  href={`/reports/${selectedReport.id}`}
                  className="px-3.5 py-1.5 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors flex items-center gap-1 shadow-sm"
                >
                  <span>View Details</span>
                  <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                </Link>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Shared Community Filter Drawer */}
      <FilterDrawer
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        filters={filters}
        onApply={handleApplyFilters}
        totalMatched={validReports.length}
        reports={reports}
        userCoords={userCoords}
      />

      <BottomNav />
    </div>
  );
}
