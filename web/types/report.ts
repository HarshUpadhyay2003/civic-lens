import { GeolocationStatus } from "@/hooks/useGeolocation";

export type ReportCategory =
  | 'garbage-accumulation'
  | 'overflowing-bin'
  | 'open-dumping'
  | 'scattered-waste'
  | 'garbage-burning'
  | 'dirty-public-area'
  | 'missed-collection';

export type ReportStatus = 'NEW' | 'VALIDATED' | 'REPORTED' | 'RESOLVED' | 'VERIFIED';

export interface CategoryOption {
  id: ReportCategory;
  title: string;
  description: string;
  icon: string;
}

export interface CanonicalLocationSnapshot {
  latitude: number | null;
  longitude: number | null;
  gpsAccuracyMeters: number | null;
  positionTimestamp: string | null;
  locationStatus: GeolocationStatus;
  locationSource: 'device_geolocation' | 'exif' | 'manual_pin';
  acquisitionStartTime?: string | null;
  acquisitionEndTime?: string | null;
  acquisitionDurationMs?: number | null;
  isExplicitlyRefreshed?: boolean;
  refreshedAt?: string | null;
}

export interface EvidenceMetadata {
  capturedAt: string;
  submittedAt?: string;
  positionTimestamp: string | null;
  latitude: number | null;
  longitude: number | null;
  gpsAccuracyMeters: number | null;
  locationSource: 'device_geolocation' | 'exif' | 'manual_pin';
  locationStatus: GeolocationStatus;
  nearbyArea?: string;
  generalizedLocationLabel?: string;
  imageOptimization?: ImageOptimizationDiagnostics;
  acquisitionStartTime?: string | null;
  acquisitionEndTime?: string | null;
  acquisitionDurationMs?: number | null;
  isTestData?: boolean;
  physicalPointLabel?: string | null;
  plannedOffsetMeters?: number | null;
  movementCondition?: 'STATIONARY' | 'WALKING' | null;
  testBatchId?: string | null;
  physicalTargetId?: string | null;
  captureSequence?: number | null;
  approxMovementSteps?: number | null;
  movementDistanceEstimateMeters?: number | null;
  locationSnapshot?: CanonicalLocationSnapshot | null;
  isExplicitlyRefreshed?: boolean;
}

export interface Report {
  id: string;
  referenceCode?: string;
  nearbyArea?: string;
  generalizedLocationLabel?: string;
  image: string;
  latitude: number | null;
  longitude: number | null;
  gpsAccuracyMeters: number | null;
  locationSource: 'device_geolocation' | 'exif' | 'manual_pin';
  locationStatus: GeolocationStatus;
  positionTimestamp: string | null;
  capturedAt: string;
  submittedAt: string;
  category: ReportCategory;
  categoryLabel: string;
  userConfirmed: boolean;
  status: ReportStatus;
  groupedCount?: number;
  consentNoticeVersion?: string;
  consentAcceptedAt?: string | null;
  isTestData?: boolean;
  locationSnapshot?: CanonicalLocationSnapshot | null;
  isExplicitlyRefreshed?: boolean;

  // Spatial & Administrative Context Extensions (for future milestones)
  administrativeAreaId?: string;
  wardId?: string;
  wardName?: string;
  blockId?: string;
  blockName?: string;
  localityName?: string;
  incidentId?: string;

  // Temporary Latency Diagnostic Instrumentation
  diagnosticTiming?: LatencyDiagnostic;
  imageOptimization?: ImageOptimizationDiagnostics;
  evidenceMetadata?: EvidenceMetadata;
}

export interface ImageOptimizationDiagnostics {
  profileName: string;
  maxDimension: number;
  quality: number;
  originalWidth: number;
  originalHeight: number;
  originalSizeBytes: number;
  originalSizeKb: number;
  optimizedWidth: number;
  optimizedHeight: number;
  optimizedSizeBytes: number;
  optimizedSizeKb: number;
  compressionRatio: number;
  processingMs: number;
}

export interface LatencyDiagnostic {
  positionTimestamp: string | null;
  capturedTimestamp: string;
  submitStartedTimestamp: string;
  serverReceivedTimestamp: string;
  dbInsertStartedTimestamp: string;
  dbInsertCompletedTimestamp: string;
  responseStartedTimestamp: string;
  clientResponseReceivedTimestamp?: string;
  uiUpdatedTimestamp?: string;
  // Calculated metrics
  gpsToCaptureSec: number | null;
  idbWriteMs: number;
  payloadSizeKb: number;
  clientToServerSec: number;
  dbInsertMs: number;
  serverProcessingMs: number;
  serverToClientSec: number;
  uiUpdateMs: number;
  totalRoundTripSec: number;
  totalCaptureToUiSec: number;

  // Granular Server Processing Breakdown
  serverTiming?: ServerStageTiming;
  imageOptimization?: ImageOptimizationDiagnostics;
}

export interface ServerStageTiming {
  requestReceivedTimestamp: string;
  requestBodyReadMs: number;
  jsonParseMs: number;
  imageExtractionMs: number;
  imageValidationMs: number;
  metadataValidationMs: number;
  gpsValidationMs: number;
  geospatialPrepMs: number;
  dbInitCheckMs: number;
  dbConnectionAcquireMs: number;
  dbQueryExecMs: number;
  dbInsertMs: number;
  responseConstructionMs: number;
  totalServerProcessingMs: number;
  sumOfMeasuredStagesMs: number;
  unaccountedServerTimeMs: number;
}

