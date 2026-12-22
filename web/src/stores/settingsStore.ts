import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { Season } from "@/lib/map/season";

export type Theme = "dark" | "light";
export type SpeedUnit = "kmh" | "mph";
export type TempUnit = "c" | "f";
/** hp = mechanical horsepower, ps = metric horsepower. */
export type PowerUnit = "hp" | "kw" | "ps";
/** kgm = kilogram-force metre (kgf·m). */
export type TorqueUnit = "nm" | "lbft" | "kgm";
export type BoostUnit = "psi" | "bar" | "kpa";
export type MapViewMode = "north" | "car";
/** "auto" follows the game's weekly rotation (`SEASON_SCHEDULE`); a season pins that map image. */
export type MapSeasonSetting = "auto" | Season;

type SettingsState = {
  theme: Theme;
  speedUnit: SpeedUnit;
  tempUnit: TempUnit;
  powerUnit: PowerUnit;
  torqueUnit: TorqueUnit;
  boostUnit: BoostUnit;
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
  /**
   * Settings → Features (experimental): the expanded map and GPS routes. Off by default; while off, the map has no
   * expand button, no route or destination pin is shown anywhere and `NavigationEngine` loads no road data.
   */
  gpsNavigation: boolean;
  /**
   * Settings → Features (experimental): community map markers (races, PR stunts, discoveries...) on the dashboard map
   * and the expanded map, with a menu on the map to pick the types. Off by default; while off, no marker, marker menu
   * or marker button shows and the marker list isn't loaded.
   */
  mapMarkers: boolean;

  set: <K extends keyof Omit<SettingsState, "set">>(key: K, value: SettingsState[K]) => void;
};

/** User preferences, persisted in localStorage. */
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      theme: "dark",
      speedUnit: "kmh",
      tempUnit: "c",
      powerUnit: "hp",
      torqueUnit: "nm",
      boostUnit: "psi",
      wsUrlOverride: "",
      mapFollowCar: true,
      mapViewMode: "north",
      mapShowTrail: true,
      mapSeason: "auto",
      keepScreenAwake: true,
      gameControls: false,
      radioOnHost: false,
      gpsNavigation: false,
      mapMarkers: false,
      set: (key, value) => set({ [key]: value } as Partial<SettingsState>),
    }),
    {
      name: "fi.settings",
      // v2 added mapViewMode, v3 gameControls, v4 radioOnHost, v5 mapSeason, v6 powerUnit / torqueUnit / boostUnit,
      // v7 gpsNavigation, v8 mapMarkers (missing keys fall back to the defaults above)
      version: 8,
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

/** The measurement units chosen in Settings → Display, for code that converts several kinds of value. */
export type Units = {
  speed: SpeedUnit;
  power: PowerUnit;
  torque: TorqueUnit;
  boost: BoostUnit;
};

/** Selects `Units`: subscribe with `useShallow`, it builds a new object each call. */
export const selectUnits = (s: SettingsState): Units => ({
  speed: s.speedUnit,
  power: s.powerUnit,
  torque: s.torqueUnit,
  boost: s.boostUnit,
});
