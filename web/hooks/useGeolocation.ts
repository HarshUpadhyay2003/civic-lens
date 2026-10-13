"use client";

import { useState, useEffect, useCallback, useRef } from "react";

export type GeolocationStatus =
  | "IDLE"
  | "ACQUIRING"
  | "SUCCESS"
  | "LOW_ACCURACY"
  | "PERMISSION_DENIED"
  | "TIMEOUT"
  | "UNAVAILABLE";

export interface GeolocationData {
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  status: GeolocationStatus;
  errorMessage: string | null;
  acquiredAt: string | null;
  positionTimestamp: string | null;
}

export function useGeolocation() {
  const [geoState, setGeoState] = useState<GeolocationData>({
    latitude: null,
    longitude: null,
    accuracy: null,
    status: "IDLE",
    errorMessage: null,
    acquiredAt: null,
    positionTimestamp: null,
  });

  const watchIdRef = useRef<number | null>(null);
  const bestAccuracyRef = useRef<number | null>(null);

  const startWatching = useCallback(() => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setGeoState({
        latitude: null,
        longitude: null,
        accuracy: null,
        status: "UNAVAILABLE",
        errorMessage: "Geolocation is not supported by your device or browser.",
        acquiredAt: null,
        positionTimestamp: null,
      });
      return;
    }

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    setGeoState((prev) => ({
      ...prev,
      status: prev.latitude ? prev.status : "ACQUIRING",
      errorMessage: null,
    }));

    const options: PositionOptions = {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0, // Force fresh hardware reading
    };

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const currentAccuracy = position.coords.accuracy;
        const roundedAccuracy = Math.round(currentAccuracy * 10) / 10;
        const posIsoTimestamp = position.timestamp
          ? new Date(position.timestamp).toISOString()
          : null;

        // Accept fix if it's the first fix or if it improves accuracy or maintains fresh fix
        if (
          bestAccuracyRef.current === null ||
          currentAccuracy <= bestAccuracyRef.current + 5
        ) {
          if (bestAccuracyRef.current === null || currentAccuracy < bestAccuracyRef.current) {
            bestAccuracyRef.current = currentAccuracy;
          }

          const isLowAccuracy = currentAccuracy > 20;

          setGeoState({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: roundedAccuracy,
            status: isLowAccuracy ? "LOW_ACCURACY" : "SUCCESS",
            errorMessage: null,
            acquiredAt: posIsoTimestamp || new Date().toISOString(),
            positionTimestamp: posIsoTimestamp,
          });
        }
      },
      (error) => {
        let status: GeolocationStatus = "UNAVAILABLE";
        let message = "Could not determine your location.";

        switch (error.code) {
          case error.PERMISSION_DENIED:
            status = "PERMISSION_DENIED";
            message =
              "Location permission is required to attach location evidence.";
            break;
          case error.TIMEOUT:
            status = "TIMEOUT";
            message = "Location request timed out. Please try again.";
            break;
          case error.POSITION_UNAVAILABLE:
            status = "UNAVAILABLE";
            message = "Location information is unavailable on your device.";
            break;
        }

        setGeoState((prev) => {
          if (prev.latitude !== null && prev.longitude !== null) {
            return prev;
          }
          return {
            latitude: null,
            longitude: null,
            accuracy: null,
            status,
            errorMessage: message,
            acquiredAt: null,
            positionTimestamp: null,
          };
        });
      },
      options
    );
  }, []);

  const stopWatching = useCallback(() => {
    if (watchIdRef.current !== null && typeof window !== "undefined" && "geolocation" in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      startWatching();
    }, 0);

    return () => {
      clearTimeout(timer);
      stopWatching();
    };
  }, [startWatching, stopWatching]);

  return {
    ...geoState,
    retry: startWatching,
    refresh: startWatching,
    stopWatching,
  };
}
