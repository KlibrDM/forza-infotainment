import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type Theme = "dark" | "light";
export type SpeedUnit = "kmh" | "mph";
export type TempUnit = "c" | "f";
export type MapViewMode = "north" | "car";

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
  keepScreenAwake: boolean;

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
      keepScreenAwake: true,
      set: (key, value) => set({ [key]: value } as Partial<SettingsState>),
    }),
    {
      name: "fi.settings",
      version: 2, // v2 added mapViewMode (missing keys fall back to the defaults above)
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
