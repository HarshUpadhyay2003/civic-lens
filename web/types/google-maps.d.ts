/**
 * Minimal Type Declarations for Google Maps JavaScript API
 * Tailored for CivicLens Clean (no external @types/google.maps package required).
 */

declare global {
  interface Window {
    google?: typeof google;
    gm_authFailure?: () => void;
    __googleMapsCallback?: () => void;
  }

  namespace google {
    namespace maps {
      interface LatLngLiteral {
        lat: number;
        lng: number;
      }

      class LatLng {
        constructor(lat: number, lng: number);
        lat(): number;
        lng(): number;
      }

      class LatLngBounds {
        constructor(sw?: LatLng | LatLngLiteral, ne?: LatLng | LatLngLiteral);
        extend(point: LatLng | LatLngLiteral): LatLngBounds;
        getCenter(): LatLng;
        isEmpty(): boolean;
      }

      interface Padding {
        top?: number;
        right?: number;
        bottom?: number;
        left?: number;
      }

      interface MapOptions {
        center?: LatLng | LatLngLiteral;
        zoom?: number;
        mapTypeId?: string;
        disableDefaultUI?: boolean;
        zoomControl?: boolean;
        mapTypeControl?: boolean;
        scaleControl?: boolean;
        streetViewControl?: boolean;
        rotateControl?: boolean;
        fullscreenControl?: boolean;
        mapId?: string;
        gestureHandling?: "cooperative" | "greedy" | "none" | "auto" | string;
        styles?: Array<{
          featureType?: string;
          elementType?: string;
          stylers?: Array<Record<string, unknown>>;
        }>;
      }

      class Map {
        constructor(mapDiv: HTMLElement, opts?: MapOptions);
        setCenter(latLng: LatLng | LatLngLiteral): void;
        panTo(latLng: LatLng | LatLngLiteral): void;
        setZoom(zoom: number): void;
        fitBounds(bounds: LatLngBounds, padding?: number | Padding): void;
        getCenter(): LatLng | undefined;
        getZoom(): number | undefined;
        addListener(eventName: string, handler: (...args: unknown[]) => void): MapsEventListener;
      }

      interface MarkerOptions {
        position: LatLng | LatLngLiteral;
        map?: Map | null;
        title?: string;
        icon?: string | Icon | Symbol;
        animation?: unknown;
        zIndex?: number;
      }

      interface Icon {
        url: string;
        scaledSize?: Size;
        size?: Size;
        origin?: Point;
        anchor?: Point;
      }

      interface Symbol {
        path: string | number;
        fillColor?: string;
        fillOpacity?: number;
        scale?: number;
        strokeColor?: string;
        strokeWeight?: number;
        anchor?: Point;
      }

      class Size {
        constructor(width: number, height: number, widthUnit?: string, heightUnit?: string);
        width: number;
        height: number;
      }

      class Point {
        constructor(x: number, y: number);
        x: number;
        y: number;
      }

      class Marker {
        constructor(opts?: MarkerOptions);
        setMap(map: Map | null): void;
        setPosition(latlng: LatLng | LatLngLiteral): void;
        setTitle(title: string): void;
        setIcon(icon: string | Icon | Symbol): void;
        setZIndex?(zIndex: number): void;
        addListener(eventName: string, handler: (...args: unknown[]) => void): MapsEventListener;
      }

      namespace marker {
        interface AdvancedMarkerElementOptions {
          map?: Map | null;
          position?: LatLng | LatLngLiteral | null;
          title?: string;
          content?: Node | null;
          zIndex?: number | null;
          gmpDraggable?: boolean;
          gmpClickable?: boolean;
        }

        class AdvancedMarkerElement {
          constructor(opts?: AdvancedMarkerElementOptions);
          map: Map | null;
          position: LatLng | LatLngLiteral | null;
          title: string;
          content: Node | null;
          zIndex: number | null;
          element: HTMLElement;
          gmpClickable?: boolean;
          addListener(eventName: string, handler: (...args: unknown[]) => void): MapsEventListener;
          addEventListener(type: string, listener: (event?: Event) => void, options?: boolean | AddEventListenerOptions): void;
          removeEventListener(type: string, listener: (event?: Event) => void, options?: boolean | EventListenerOptions): void;
        }

        interface PinElementOptions {
          background?: string;
          borderColor?: string;
          glyphColor?: string;
          glyph?: string | Element | URL;
          scale?: number;
        }

        class PinElement {
          constructor(opts?: PinElementOptions);
          element: HTMLElement;
        }
      }

      interface MapsEventListener {
        remove(): void;
      }

      namespace event {
        function clearInstanceListeners(instance: unknown): void;
        function trigger(instance: unknown, eventName: string, ...args: unknown[]): void;
      }
    }
  }
}

export {};
