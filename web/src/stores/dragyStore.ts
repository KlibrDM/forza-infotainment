import { create } from "zustand";

import { INITIAL_DRAGY_STATE, type DragyState } from "@/features/dragy/lib/dragyRun";
import type { RecordKind, SaveEntry, SaveMap } from "@/features/dragy/lib/records";

type DragyStoreState = {
  /**
   * Current run, for display. `DragyTracker` owns the live state (it sees every packet) and copies it here at most
   * once per animation frame while the Dragy screen is open. Not persisted: a reload starts with no run.
   */
  tracker: DragyState;
  /** What happened to each result's save, keyed by kind (an entry only applies to its run and mark). */
  saves: SaveMap;

  setTracker: (tracker: DragyState) => void;
  setSave: (kind: RecordKind, entry: SaveEntry) => void;
  /** Back to "no run" (the Dragy screen was closed). */
  clear: () => void;
};

/** Dragy timing state. Subscribe with narrow selectors. */
export const useDragyStore = create<DragyStoreState>()((set) => ({
  tracker: INITIAL_DRAGY_STATE,
  saves: {},

  setTracker: (tracker) => set({ tracker }),
  setSave: (kind, entry) => set((s) => ({ saves: { ...s.saves, [kind]: entry } })),
  clear: () => set({ tracker: INITIAL_DRAGY_STATE, saves: {} }),
}));
