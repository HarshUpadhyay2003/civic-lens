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

export interface Report {
  id: string;
  image: string;
  latitude: number;
  longitude: number;
  gpsAccuracy: number;
  capturedAt: string;
  category: ReportCategory;
  categoryLabel: string;
  locationName: string;
  sector: string;
  aiObservation: string;
  aiConfidence: number;
  userConfirmed: boolean;
  status: ReportStatus;
  groupedCount?: number;

  // Spatial & Administrative Context Extensions
  locationSource?: 'device_geolocation' | 'exif' | 'manual_pin';
  administrativeAreaId?: string;
  wardId?: string;
  wardName?: string;
  blockId?: string;
  blockName?: string;
  localityName?: string;
  incidentId?: string;
}
