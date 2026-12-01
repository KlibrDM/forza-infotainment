import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { DRIVE_MODES, type DriveMode } from "@/features/gearbox/lib/shiftRules";

type GearboxState = {
  /** Shift points used by the auto gearbox. */
  driveMode: DriveMode;
  /** When on, the web app asks the host to press the shift keys. */
  autoEnabled: boolean;

  setDriveMode: (mode: DriveMode) => void;
  setAutoEnabled: (enabled: boolean) => void;
  toggleAuto: () => void;
};

/** Auto gearbox preferences, persisted in localStorage. */
export const useGearboxStore = create<GearboxState>()(
  persist(
    (set) => ({
      driveMode: "dynamic",
      autoEnabled: false,

      setDriveMode: (driveMode) => set({ driveMode }),
      setAutoEnabled: (autoEnabled) => set({ autoEnabled }),
      toggleAuto: () => set((s) => ({ autoEnabled: !s.autoEnabled })),
    }),
    {
      name: "fi.gearbox",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ driveMode: s.driveMode, autoEnabled: s.autoEnabled }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<GearboxState>;
        return {
          ...current,
          ...(DRIVE_MODES.includes(p.driveMode as DriveMode) ? { driveMode: p.driveMode } : {}),
          ...(typeof p.autoEnabled === "boolean" ? { autoEnabled: p.autoEnabled } : {}),
        };
      },
    },
  ),
);
