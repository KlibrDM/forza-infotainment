import { CalendarDays, Camera, CarFront, LayoutGrid, Phone, Radio, Settings, type LucideIcon } from "lucide-react";
import { lazy, type ComponentType, type LazyExoticComponent } from "react";

import type { ScreenCoverage, ScreenId } from "@/features/screens/screenIds";

export type ScreenDefinition = {
  title: string;
  icon: LucideIcon;
  coverage: ScreenCoverage;
  component: LazyExoticComponent<ComponentType>;
};

const placeholder = (name: "VehicleScreen" | "PhoneScreen" | "CalendarScreen" | "CameraScreen" | "AppsScreen") =>
  lazy(() => import("@/features/screens/placeholders").then((m) => ({ default: m[name] })));

/** Every screen that can be opened from the dock. Screens are code-split. */
export const SCREENS: Record<ScreenId, ScreenDefinition> = {
  vehicle: { title: "Vehicle", icon: CarFront, coverage: "map", component: placeholder("VehicleScreen") },
  media: {
    title: "Media",
    icon: Radio,
    coverage: "map",
    component: lazy(() => import("@/features/radio/RadioScreen").then((m) => ({ default: m.RadioScreen }))),
  },
  phone: { title: "Phone", icon: Phone, coverage: "map", component: placeholder("PhoneScreen") },
  calendar: { title: "Calendar", icon: CalendarDays, coverage: "map", component: placeholder("CalendarScreen") },
  camera: { title: "Camera", icon: Camera, coverage: "map", component: placeholder("CameraScreen") },
  apps: { title: "Apps", icon: LayoutGrid, coverage: "map", component: placeholder("AppsScreen") },
  settings: {
    title: "Settings",
    icon: Settings,
    coverage: "map-and-details",
    component: lazy(() => import("@/features/settings/SettingsScreen").then((m) => ({ default: m.SettingsScreen }))),
  },
};
