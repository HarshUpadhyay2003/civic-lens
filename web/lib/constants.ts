import { CategoryOption, Report } from "@/types/report";

export const CATEGORY_OPTIONS: CategoryOption[] = [
  {
    id: "garbage-accumulation",
    title: "Garbage accumulation",
    description: "Bulk debris, bags, roadside piles",
    icon: "delete_sweep",
  },
  {
    id: "overflowing-bin",
    title: "Overflowing bin",
    description: "Public receptacle at or beyond 100% capacity",
    icon: "delete_forever",
  },
  {
    id: "open-dumping",
    title: "Open dumping",
    description: "Unauthorized construction debris or commercial loads",
    icon: "warning",
  },
  {
    id: "scattered-waste",
    title: "Scattered waste",
    description: "Dispersed litter, paper wind-drift, small bottles",
    icon: "scatter_plot",
  },
  {
    id: "garbage-burning",
    title: "Garbage burning",
    description: "Active smoldering or charred residue patch",
    icon: "local_fire_department",
  },
  {
    id: "dirty-public-area",
    title: "Dirty public area",
    description: "Soiled pavement, public stairs, or dirty transit stop",
    icon: "sanitizer",
  },
  {
    id: "missed-collection",
    title: "Missed collection",
    description: "Scheduled bin pickup missed or delayed bin clearance",
    icon: "schedule",
  },
];

export const INITIAL_REPORTS: Report[] = [
  {
    id: "REP-8492",
    image:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAnEwk2L8dU6xY8GyyGsxuX2Ujc4zdYP1yoQcagHjNATUeUxMTVFC4ErRUTFkcHXQKgDHnyHI31wXULVA8Z1y3plozAVhDfvoBRSlD3nEXSp3R9LeSzvGsnuZhIVtGzbttBxzaclNEcLSAT4yWPP-agiyPIEel8XLtU2zYuKAKdutAdv-ZApS-5shv3NY8kjQNcpXGe2xCvF7H6yljc9y3S5jmmSQ44omE1se-DffxVk7eprl28d9n_",
    latitude: 28.6139,
    longitude: 77.209,
    gpsAccuracy: 4.2,
    capturedAt: "2 hours ago",
    category: "garbage-accumulation",
    categoryLabel: "Garbage accumulation",
    locationName: "Sector 12 curb · Near Oak Tree",
    sector: "Sector 12",
    aiObservation:
      "We detected scattered packaging, discarded containers, and plastic waste bags alongside the sidewalk curb and tree planter basin.",
    aiConfidence: 87,
    userConfirmed: true,
    status: "REPORTED",
    groupedCount: 3,
  },
  {
    id: "REP-8493",
    image:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAnEwk2L8dU6xY8GyyGsxuX2Ujc4zdYP1yoQcagHjNATUeUxMTVFC4ErRUTFkcHXQKgDHnyHI31wXULVA8Z1y3plozAVhDfvoBRSlD3nEXSp3R9LeSzvGsnuZhIVtGzbttBxzaclNEcLSAT4yWPP-agiyPIEel8XLtU2zYuKAKdutAdv-ZApS-5shv3NY8kjQNcpXGe2xCvF7H6yljc9y3S5jmmSQ44omE1se-DffxVk7eprl28d9n_",
    latitude: 28.6145,
    longitude: 77.2102,
    gpsAccuracy: 8.1,
    capturedAt: "45 mins ago",
    category: "overflowing-bin",
    categoryLabel: "Overflowing bin",
    locationName: "North entrance · Main Market",
    sector: "Sector 12",
    aiObservation:
      "Possible waste detected near commercial receptacle overflowing onto public walkway.",
    aiConfidence: 91,
    userConfirmed: true,
    status: "NEW",
    groupedCount: 2,
  },
];
