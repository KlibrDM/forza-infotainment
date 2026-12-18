import { ChartLine, Gauge, LayoutList, Navigation, Radio, Settings, TableDictionary, Timer, type LucideIcon } from "lucide-react";

import type { ScreenId } from "@/features/screens/screenIds";

export type MenuAction = "navigate";

export type MenuItem = {
  id: string;
  label: string;
  icon: LucideIcon;
} & ({ type: "screen"; screen: ScreenId } | { type: "action"; action: MenuAction });

/** Items shown in the bottom dock, left to right. */
export const DOCK_ITEMS: MenuItem[] = [
  { id: "navigate", label: "Navigation", icon: Navigation, type: "action", action: "navigate" },
  { id: "media", label: "Media", icon: Radio, type: "screen", screen: "media" },
  { id: "stats", label: "Live stats", icon: LayoutList, type: "screen", screen: "stats" },
  { id: "live-chart", label: "Live chart", icon: ChartLine, type: "screen", screen: "live-chart" },
  { id: "dragy", label: "Dragy", icon: Timer, type: "screen", screen: "dragy" },
  { id: "car-stats", label: "Car stats", icon: TableDictionary, type: "screen", screen: "car-stats" },
  { id: "clusters", label: "Instrument cluster", icon: Gauge, type: "screen", screen: "clusters" },
  { id: "settings", label: "Settings", icon: Settings, type: "screen", screen: "settings" },
];
