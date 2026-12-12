import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { Season } from "@/lib/map/season";

export type Theme = "dark" | "light";
export type SpeedUnit = "kmh" | "mph";
export type TempUnit = "c" | "f";
export type MapViewMode = "north" | "car";
/** "auto" follows the game's weekly rotation (`SEASON_SCHEDULE`); a season pins that map image. */
export type MapSeasonSetting = "auto" | Season;

type SettingsState = {
  theme: Theme;
  speedUnit: SpeedUnit;
  tempUnit: TempUnit;
  /** Empty = same-origin `/ws`. */
  wsUrlOverride: string;
  mapFollowCar: boolean;
  /** "north" = classic north-up map; "car" = heading-up, car near the bottom, tilted. */
  mapViewMode: MapViewMode;
  mapShowTrail: boolean;
  /** Which season's map image to show (season buttons, top-left of the map). */
  mapSeason: MapSeasonSetting;
  keepScreenAwake: boolean;
  /**
   * Settings → Features: lets this screen press keys in the game through the host (auto gearbox, drag gear selector,
   * convertible / track / drift button). Off by default; while off, their buttons are hidden, the gear knob can't be
   * dragged and no `keyPress` reaches the host (`TelemetryConnection` drops it).
   */
  gameControls: boolean;
  /**
   * Settings → Features: the radio plays on the host PC (through the desktop app) instead of this device. The radio
   * controls stay here; `RadioEngine` sends the wanted state to the host instead of playing it. Per device.
   */
  radioOnHost: boolean;

  set: <K extends keyof Omit<SettingsState, "set">>(key: K, value: SettingsState[K]) => void;
};

/** User preferences, persisted in localStorage. */
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      theme: "dark",
      speedUnit: "kmh",
      tempUnit: "c",
      wsUrlOverride: "",
      mapFollowCar: true,
      mapViewMode: "north",
      mapShowTrail: true,
      mapSeason: "auto",
      keepScreenAwake: true,
      gameControls: false,
      radioOnHost: false,
      set: (key, value) => set({ [key]: value } as Partial<SettingsState>),
    }),
    {
      name: "fi.settings",
      // v2 added mapViewMode, v3 gameControls, v4 radioOnHost, v5 mapSeason (missing keys fall back to the defaults above)
      version: 5,
      migrate: (persisted) => persisted as SettingsState,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => {
        const persisted: Partial<SettingsState> = { ...state };
        delete persisted.set; // functions are not persisted
        return persisted;
      },
    },
  ),
);
