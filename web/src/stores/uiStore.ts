import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { DEFAULT_SCREEN_LAYOUT, restoreScreenLayout } from "@/features/screens/lib/screenLayout";
import type { ScreenId } from "@/features/screens/screenIds";

export type MapMode = "normal" | "calibrate";

type UiState = {
  /** Screen opened from the dock, rendered over the map (or map + details). Restored after a reload. */
  activeScreen: ScreenId | null;
  /** Not persisted: a reload always comes back to the normal map, never mid-calibration. */
  mapMode: MapMode;
  /**
   * Split view preference for screens that support it: the map keeps half of its column and the
   * screen takes the other half. Remembered while screens open and close, and across reloads.
   */
  splitView: boolean;

  openScreen: (id: ScreenId) => void;
  toggleScreen: (id: ScreenId) => void;
  closeScreen: () => void;
  setMapMode: (mode: MapMode) => void;
  toggleSplitView: () => void;
};

/** Shell layout state. The open screen and split view are persisted in localStorage so a refresh keeps them. */
export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      ...DEFAULT_SCREEN_LAYOUT,
      mapMode: "normal",

      openScreen: (id) => set({ activeScreen: id }),
      toggleScreen: (id) => set((s) => ({ activeScreen: s.activeScreen === id ? null : id })),
      closeScreen: () => set({ activeScreen: null }),
      // Calibration needs the map visible and clickable, so it closes any screen.
      setMapMode: (mapMode) => set(mapMode === "calibrate" ? { mapMode, activeScreen: null } : { mapMode }),
      toggleSplitView: () => set((s) => ({ splitView: !s.splitView })),
    }),
    {
      name: "fi.ui",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ activeScreen: s.activeScreen, splitView: s.splitView }),
      merge: (persisted, current) => ({ ...current, ...restoreScreenLayout(persisted) }),
    },
  ),
);
