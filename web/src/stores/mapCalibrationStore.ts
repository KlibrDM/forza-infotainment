import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { MAP_CONFIG, SHIPPED_CALIBRATIONS } from "@/config/map";
import type { CalibrationData, CalibrationMethod, ImagePoint, WorldPoint } from "@/lib/map/calibration";

type CalibrationState = {
  /** Calibrations keyed by map id so swapping images never mixes them up. */
  byMap: Record<string, CalibrationData>;
  /** Point that receives the next click on the map. */
  selectedPointId: string | null;

  addPoint: (world: WorldPoint) => string;
  updateWorld: (id: string, world: WorldPoint) => void;
  setImagePoint: (id: string, image: ImagePoint) => void;
  removePoint: (id: string) => void;
  selectPoint: (id: string | null) => void;
  setMethod: (method: CalibrationMethod) => void;
  setMirror: (mirror: boolean) => void;
  setHeadingOffset: (deg: number) => void;
  replace: (data: CalibrationData) => void;
  clearPoints: () => void;
  resetToDefault: () => void;
};

const defaultFor = (mapId: string): CalibrationData => {
  const shipped = SHIPPED_CALIBRATIONS.find((c) => c.mapId === mapId);
  return shipped
    ? structuredClone(shipped)
    : { version: 1, mapId, points: [], method: "auto", mirror: true, headingOffsetDeg: 0 };
};

let counter = 0;
const newId = () => `p${Date.now().toString(36)}${(counter++).toString(36)}`;

export const useMapCalibrationStore = create<CalibrationState>()(
  persist(
    (set) => {
      /** Apply an update to the calibration of the active map. */
      const edit = (fn: (c: CalibrationData) => CalibrationData) =>
        set((s) => {
          const current = s.byMap[MAP_CONFIG.id] ?? defaultFor(MAP_CONFIG.id);
          return { byMap: { ...s.byMap, [MAP_CONFIG.id]: fn(current) } };
        });

      return {
        byMap: {},
        selectedPointId: null,

        addPoint: (world) => {
          const id = newId();
          edit((c) => ({ ...c, points: [...c.points, { id, world, image: null }] }));
          set({ selectedPointId: id });
          return id;
        },
        updateWorld: (id, world) =>
          edit((c) => ({ ...c, points: c.points.map((p) => (p.id === id ? { ...p, world } : p)) })),
        setImagePoint: (id, image) =>
          edit((c) => ({ ...c, points: c.points.map((p) => (p.id === id ? { ...p, image } : p)) })),
        removePoint: (id) => {
          edit((c) => ({ ...c, points: c.points.filter((p) => p.id !== id) }));
          set((s) => (s.selectedPointId === id ? { selectedPointId: null } : {}));
        },
        selectPoint: (selectedPointId) => set({ selectedPointId }),
        setMethod: (method) => edit((c) => ({ ...c, method })),
        setMirror: (mirror) => edit((c) => ({ ...c, mirror })),
        setHeadingOffset: (headingOffsetDeg) => edit((c) => ({ ...c, headingOffsetDeg })),
        replace: (data) => {
          edit(() => ({ ...data, mapId: MAP_CONFIG.id }));
          set({ selectedPointId: null });
        },
        clearPoints: () => {
          edit((c) => ({ ...c, points: [] }));
          set({ selectedPointId: null });
        },
        resetToDefault: () => {
          set((s) => {
            const byMap = { ...s.byMap };
            delete byMap[MAP_CONFIG.id];
            return { byMap, selectedPointId: null };
          });
        },
      };
    },
    {
      name: "fi.map-calibration",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ byMap: s.byMap }),
    },
  ),
);

const DEFAULT_CALIBRATION_FOR_ACTIVE_MAP = defaultFor(MAP_CONFIG.id);

/** Calibration of the currently configured map (user edits or shipped default). */
export const selectActiveCalibration = (s: CalibrationState): CalibrationData =>
  s.byMap[MAP_CONFIG.id] ?? DEFAULT_CALIBRATION_FOR_ACTIVE_MAP;
