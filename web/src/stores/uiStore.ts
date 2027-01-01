import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { DEFAULT_SCREEN_LAYOUT, restoreScreenLayout } from "@/features/screens/lib/screenLayout";
import type { ScreenId } from "@/features/screens/screenIds";
import { VEHICLE_VIEW_IDS, restoreVehicleView, type VehicleViewId } from "@/features/vehicle/lib/vehicleViews";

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
  /** The view shown in the vehicle panel (car diagram, g-force meter). Remembered across reloads. */
  vehicleView: VehicleViewId;
  /**
   * The map expanded over the details panel and any screen (gear rail and dock stay visible), to pick a GPS
   * destination. Not persisted: it is a brief view, and opening a screen or calibrating closes it.
   */
  mapExpanded: boolean;
  /**
   * The map marker menu (which marker types show), on the dashboard map or the expanded one. Not persisted; closed by
   * calibrating and by expanding or closing the expanded map, so it never stays open behind another map.
   */
  markerMenuOpen: boolean;

  openScreen: (id: ScreenId) => void;
  toggleScreen: (id: ScreenId) => void;
  closeScreen: () => void;
  setMapMode: (mode: MapMode) => void;
  toggleSplitView: () => void;
  setVehicleView: (view: VehicleViewId) => void;
  setMapExpanded: (expanded: boolean) => void;
  setMarkerMenuOpen: (open: boolean) => void;
};

/** Shell layout state. The open screen, split view and vehicle panel view are persisted so a refresh keeps them. */
export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      ...DEFAULT_SCREEN_LAYOUT,
      vehicleView: VEHICLE_VIEW_IDS[0],
      mapMode: "normal",
      mapExpanded: false,
      markerMenuOpen: false,

      // A screen opened from the dock must not hide under the expanded map, so that closes.
      openScreen: (id) => set({ activeScreen: id, mapExpanded: false }),
      // Under the expanded map the open screen can't be seen, so its dock button brings it back instead of closing it.
      toggleScreen: (id) =>
        set((s) => ({ activeScreen: s.activeScreen === id && !s.mapExpanded ? null : id, mapExpanded: false })),
      closeScreen: () => set({ activeScreen: null }),
      // Calibration needs the map visible and clickable, so it closes any screen.
      setMapMode: (mapMode) =>
        set(
          mapMode === "calibrate"
            ? { mapMode, activeScreen: null, mapExpanded: false, markerMenuOpen: false }
            : { mapMode },
        ),
      toggleSplitView: () => set((s) => ({ splitView: !s.splitView })),
      setVehicleView: (vehicleView) => set({ vehicleView }),
      setMapExpanded: (mapExpanded) => set({ mapExpanded, markerMenuOpen: false }),
      setMarkerMenuOpen: (markerMenuOpen) => set({ markerMenuOpen }),
    }),
    {
      name: "fi.ui",
      version: 2, // 2: vehicleView
      migrate: (persisted) => persisted as UiState, // `merge` validates every field
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ activeScreen: s.activeScreen, splitView: s.splitView, vehicleView: s.vehicleView }),
      merge: (persisted, current) => ({
        ...current,
        ...restoreScreenLayout(persisted),
        vehicleView: restoreVehicleView(persisted),
      }),
    },
  ),
);
