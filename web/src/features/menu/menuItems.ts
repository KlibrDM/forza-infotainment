import {
  Activity,
  BadgePlus,
  CalendarDays,
  Camera,
  CarFront,
  ChartBarIncreasing,
  LayoutGrid,
  Navigation,
  Phone,
  Radio,
  Settings,
  Timer,
  type LucideIcon,
} from "lucide-react";

import type { ScreenId } from "@/features/screens/screenIds";

export type MenuAction = "navigate" | "register-car";

export type MenuItem = {
  id: string;
  label: string;
  icon: LucideIcon;
} & ({ type: "screen"; screen: ScreenId } | { type: "action"; action: MenuAction });

/** Items shown in the bottom dock, left to right. */
export const DOCK_ITEMS: MenuItem[] = [
  { id: "navigate", label: "Navigation", icon: Navigation, type: "action", action: "navigate" },
  { id: "media", label: "Media", icon: Radio, type: "screen", screen: "media" },
  { id: "vehicle", label: "Vehicle", icon: CarFront, type: "screen", screen: "vehicle" },
  { id: "stats", label: "Live stats", icon: Activity, type: "screen", screen: "stats" },
  { id: "dragy", label: "Dragy", icon: Timer, type: "screen", screen: "dragy" },
  { id: "car-stats", label: "Car stats", icon: ChartBarIncreasing, type: "screen", screen: "car-stats" },
  { id: "phone", label: "Phone", icon: Phone, type: "screen", screen: "phone" },
  { id: "calendar", label: "Calendar", icon: CalendarDays, type: "screen", screen: "calendar" },
  { id: "camera", label: "Camera", icon: Camera, type: "screen", screen: "camera" },
  { id: "apps", label: "Apps", icon: LayoutGrid, type: "screen", screen: "apps" },
  { id: "register-car", label: "Register Car", icon: BadgePlus, type: "action", action: "register-car" },
  { id: "settings", label: "Settings", icon: Settings, type: "screen", screen: "settings" },
];
