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

// Initial reports list starts empty until real evidence reports are submitted
export const INITIAL_REPORTS: Report[] = [];
