import { create } from "zustand";

import type { ScreenId } from "@/features/screens/screenIds";

export type MapMode = "normal" | "calibrate";

type UiState = {
  /** Screen opened from the dock, rendered over the map (or map + details). */
  activeScreen: ScreenId | null;
  mapMode: MapMode;
  /**
   * Split view preference for screens that support it: the map keeps half of its column and the
   * screen takes the other half. Remembered for the session while screens open and close.
   */
  splitView: boolean;

  openScreen: (id: ScreenId) => void;
  toggleScreen: (id: ScreenId) => void;
  closeScreen: () => void;
  setMapMode: (mode: MapMode) => void;
  toggleSplitView: () => void;
};

export const useUiStore = create<UiState>()((set) => ({
  activeScreen: null,
  mapMode: "normal",
  splitView: false,

  openScreen: (id) => set({ activeScreen: id }),
  toggleScreen: (id) => set((s) => ({ activeScreen: s.activeScreen === id ? null : id })),
  closeScreen: () => set({ activeScreen: null }),
  // Calibration needs the map visible and clickable, so it closes any screen.
  setMapMode: (mapMode) => set(mapMode === "calibrate" ? { mapMode, activeScreen: null } : { mapMode }),
  toggleSplitView: () => set((s) => ({ splitView: !s.splitView })),
}));
