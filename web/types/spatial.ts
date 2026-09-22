import { Report, ReportCategory, ReportStatus } from "./report";

export type AdministrativeAreaType =
  | "CITY"
  | "WARD"
  | "BLOCK"
  | "LOCALITY"
  | "AREA";

export interface AdministrativeArea {
  id: string;
  name: string;
  type: AdministrativeAreaType;
  parentId?: string;
  code?: string;
}

export type SpatialMatchingZone =
  | "ZONE_A_VERY_CLOSE" // 0 - 15m
  | "ZONE_B_NEARBY" // 15 - 40m
  | "ZONE_C_BROADLY_NEARBY"; // 40 - 100m+

export interface MatchFeatures {
  spatialDistanceMeters: number;
  gpsUncertaintyMeters: number;
  categoryMatch: boolean;
  categoryCompatibilityScore: number;
  timeDifferenceMinutes: number;
  spatialContextScore: number;
  visualSimilarityScore?: number;
}

export interface CandidateMatch {
  incidentId: string;
  reportId: string;
  matchScore: number;
  zone: SpatialMatchingZone;
  features: MatchFeatures;
  recommendation: "STRONG_CANDIDATE" | "UNCERTAIN_CANDIDATE" | "UNRELATED";
}

export interface PhysicalIncident {
  id: string;
  latitude: number;
  longitude: number;
  gpsAccuracyMeters: number;
  category: ReportCategory;
  status: ReportStatus;
  wardId?: string;
  wardName?: string;
  blockId?: string;
  blockName?: string;
  localityName?: string;
  administrativeAreaId?: string;
  supportingReports: Report[];
  createdAt: string;
  updatedAt: string;
}

export interface MatchingEvaluationMetrics {
  falseMergeCount: number; // Two different physical incidents incorrectly grouped
  falseSplitCount: number; // Reports from same physical incident incorrectly separated
  totalEvaluatedPairs: number;
  precision: number;
  recall: number;
}
