import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type Theme = "dark" | "light";
export type SpeedUnit = "kmh" | "mph";
export type TempUnit = "c" | "f";

type SettingsState = {
  theme: Theme;
  speedUnit: SpeedUnit;
  tempUnit: TempUnit;
  /** Empty = same-origin `/ws`. */
  wsUrlOverride: string;
  mapFollowCar: boolean;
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
      mapShowTrail: true,
      keepScreenAwake: true,
      set: (key, value) => set({ [key]: value } as Partial<SettingsState>),
    }),
    {
      name: "fi.settings",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => {
        const persisted: Partial<SettingsState> = { ...state };
        delete persisted.set; // functions are not persisted
        return persisted;
      },
    },
  ),
);
