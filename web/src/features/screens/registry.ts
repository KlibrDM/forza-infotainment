import { ChartLine, Gauge, LayoutList, Radio, Settings, TableDictionary, Timer, type LucideIcon } from "lucide-react";
import { lazy, type ComponentType, type LazyExoticComponent } from "react";

import type { ScreenCoverage, ScreenId } from "@/features/screens/screenIds";

export type ScreenDefinition = {
  title: string;
  icon: LucideIcon;
  coverage: ScreenCoverage;
  /** Offers a split-view button: the map keeps half of its column, the screen takes the other half. */
  splittable?: boolean;
  component: LazyExoticComponent<ComponentType>;
};

/** Every screen that can be opened from the dock. Screens are code-split. */
export const SCREENS: Record<ScreenId, ScreenDefinition> = {
  stats: {
    title: "Live stats",
    icon: LayoutList,
    coverage: "map",
    splittable: true,
    component: lazy(() => import("@/features/stats/StatsScreen").then((m) => ({ default: m.StatsScreen }))),
  },
  "live-chart": {
    title: "Live chart",
    icon: ChartLine,
    coverage: "map",
    splittable: true,
    component: lazy(() => import("@/features/liveChart/LiveChartScreen").then((m) => ({ default: m.LiveChartScreen }))),
  },
  dragy: {
    title: "Dragy",
    icon: Timer,
    coverage: "map",
    splittable: true,
    component: lazy(() => import("@/features/dragy/DragyScreen").then((m) => ({ default: m.DragyScreen }))),
  },
  "car-stats": {
    title: "Car stats",
    icon: TableDictionary,
    coverage: "map",
    splittable: true,
    component: lazy(() => import("@/features/carStats/CarStatsScreen").then((m) => ({ default: m.CarStatsScreen }))),
  },
  clusters: {
    title: "Instrument cluster",
    icon: Gauge,
    coverage: "map",
    splittable: true,
    component: lazy(() => import("@/features/clusters/ClustersScreen").then((m) => ({ default: m.ClustersScreen }))),
  },
  media: {
    title: "Media",
    icon: Radio,
    coverage: "map",
    splittable: true,
    component: lazy(() => import("@/features/radio/RadioScreen").then((m) => ({ default: m.RadioScreen }))),
  },
  settings: {
    title: "Settings",
    icon: Settings,
    coverage: "map-and-details",
    component: lazy(() => import("@/features/settings/SettingsScreen").then((m) => ({ default: m.SettingsScreen }))),
  },
};
