import { ImageOptimizationDiagnostics } from "@/types/report";

export type CompressionProfileKey = "HIGH_1600" | "BALANCED_1280" | "COMPACT_800";

export interface CompressionProfile {
  name: CompressionProfileKey;
  label: string;
  maxDimension: number;
  quality: number;
}

export const IMAGE_COMPRESSION_PROFILES: Record<CompressionProfileKey, CompressionProfile> = {
  HIGH_1600: {
    name: "HIGH_1600",
    label: "High Quality (1600px, Q=0.80)",
    maxDimension: 1600,
    quality: 0.80,
  },
  BALANCED_1280: {
    name: "BALANCED_1280",
    label: "Balanced Baseline (1280px, Q=0.75)",
    maxDimension: 1280,
    quality: 0.75,
  },
  COMPACT_800: {
    name: "COMPACT_800",
    label: "Compact Upload (800px, Q=0.70)",
    maxDimension: 800,
    quality: 0.70,
  },
};

export const DEFAULT_COMPRESSION_PROFILE: CompressionProfileKey = "BALANCED_1280";
const BENCHMARK_STORAGE_KEY = "civiclens_compression_profile";

/**
 * Gets currently active benchmark profile from localStorage (defaults to BALANCED_1280).
 */
export function getActiveCompressionProfile(): CompressionProfile {
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem(BENCHMARK_STORAGE_KEY) as CompressionProfileKey;
      if (stored && IMAGE_COMPRESSION_PROFILES[stored]) {
        return IMAGE_COMPRESSION_PROFILES[stored];
      }
    } catch {
      // Fallback to default
    }
  }
  return IMAGE_COMPRESSION_PROFILES[DEFAULT_COMPRESSION_PROFILE];
}

/**
 * Sets active benchmark profile key in localStorage.
 */
export function setActiveCompressionProfile(profileKey: CompressionProfileKey): void {
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(BENCHMARK_STORAGE_KEY, profileKey);
    } catch (e) {
      console.warn("Failed to set compression profile in localStorage", e);
    }
  }
}

export interface OptimizationResult {
  dataUrl: string;
  diagnostics: ImageOptimizationDiagnostics;
}

/**
 * Client-side HTML5 Canvas Image Optimizer for CivicLens Clean.
 * Resizes raw camera images while preserving aspect ratio, visual orientation,
 * and visual features for computer-vision/ML classification.
 */
export async function optimizeImage(
  file: File,
  profileKeyOverride?: CompressionProfileKey
): Promise<OptimizationResult> {
  const t0 = performance.now();
  const profile = profileKeyOverride
    ? IMAGE_COMPRESSION_PROFILES[profileKeyOverride] || getActiveCompressionProfile()
    : getActiveCompressionProfile();

  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Unsupported file type. Please select a valid image file."));
      return;
    }

    const originalSizeBytes = file.size;
    const originalSizeKb = Math.round((originalSizeBytes / 1024) * 100) / 100;

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file from disk/device."));

    reader.onload = (event) => {
      const srcDataUrl = event.target?.result as string;
      if (!srcDataUrl) {
        reject(new Error("Image data URL conversion failed."));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error("Failed to decode image data into HTMLImageElement."));

      img.onload = () => {
        try {
          const originalWidth = img.naturalWidth || img.width;
          const originalHeight = img.naturalHeight || img.height;

          if (originalWidth === 0 || originalHeight === 0) {
            reject(new Error("Corrupted or zero-dimension image file."));
            return;
          }

          // Calculate aspect-ratio-preserving dimensions
          let targetWidth = originalWidth;
          let targetHeight = originalHeight;
          const maxDim = profile.maxDimension;

          if (originalWidth > maxDim || originalHeight > maxDim) {
            if (originalWidth >= originalHeight) {
              targetWidth = maxDim;
              targetHeight = Math.round((originalHeight / originalWidth) * maxDim);
            } else {
              targetHeight = maxDim;
              targetWidth = Math.round((originalWidth / originalHeight) * maxDim);
            }
          }

          // Draw on HTML5 Canvas
          const canvas = document.createElement("canvas");
          canvas.width = targetWidth;
          canvas.height = targetHeight;

          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("Could not acquire 2D Canvas rendering context."));
            return;
          }

          // High-quality image smoothing
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

          // Export as optimized JPEG Base64 Data URL
          const optimizedDataUrl = canvas.toDataURL("image/jpeg", profile.quality);
          const t1 = performance.now();
          const processingMs = Math.round((t1 - t0) * 100) / 100;

          // Compute size & ratio
          const optimizedSizeBytes = Math.round((optimizedDataUrl.length * 3) / 4);
          const optimizedSizeKb = Math.round((optimizedSizeBytes / 1024) * 100) / 100;
          const compressionRatio =
            optimizedSizeBytes > 0
              ? Math.round((originalSizeBytes / optimizedSizeBytes) * 10) / 10
              : 1;

          const diagnostics: ImageOptimizationDiagnostics = {
            profileName: profile.name,
            maxDimension: profile.maxDimension,
            quality: profile.quality,
            originalWidth,
            originalHeight,
            originalSizeBytes,
            originalSizeKb,
            optimizedWidth: targetWidth,
            optimizedHeight: targetHeight,
            optimizedSizeBytes,
            optimizedSizeKb,
            compressionRatio,
            processingMs,
          };

          console.log(
            `[IMAGE OPTIMIZER] Profile: ${profile.name} | Original: ${originalSizeKb} KB (${originalWidth}x${originalHeight}) -> Optimized: ${optimizedSizeKb} KB (${targetWidth}x${targetHeight}) [${compressionRatio}x reduction in ${processingMs} ms]`
          );

          resolve({
            dataUrl: optimizedDataUrl,
            diagnostics,
          });
        } catch (err) {
          reject(err instanceof Error ? err : new Error("Canvas image optimization error."));
        }
      };

      img.src = srcDataUrl;
    };

    reader.readAsDataURL(file);
  });
}
