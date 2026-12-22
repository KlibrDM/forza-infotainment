import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { DEFAULT_HIDDEN_MARKER_TYPES } from "@/config/markers";

type MarkerState = {
  /**
   * Marker types turned off in the marker menu. Kept as the hidden ones, so a type that is new in the data shows
   * until the player hides it.
   */
  hiddenTypes: string[];

  setTypeVisible: (type: string, visible: boolean) => void;
  /** Shows or hides all of `types` at once. */
  setAllVisible: (types: readonly string[], visible: boolean) => void;
};

/** Which community map markers show (Settings → Features → Map markers), persisted in localStorage. */
export const useMarkerStore = create<MarkerState>()(
  persist(
    (set) => ({
      hiddenTypes: [...DEFAULT_HIDDEN_MARKER_TYPES],

      setTypeVisible: (type, visible) =>
        set((s) => ({
          hiddenTypes: visible ? s.hiddenTypes.filter((t) => t !== type) : [...new Set([...s.hiddenTypes, type])],
        })),
      setAllVisible: (types, visible) =>
        set((s) => {
          const hidden = new Set(s.hiddenTypes);
          for (const type of types) {
            if (visible) hidden.delete(type);
            else hidden.add(type);
          }
          return { hiddenTypes: [...hidden] };
        }),
    }),
    {
      name: "fi.map-markers",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ hiddenTypes: s.hiddenTypes }),
      merge: (persisted, current) => {
        const hidden = (persisted as { hiddenTypes?: unknown } | undefined)?.hiddenTypes;
        return Array.isArray(hidden)
          ? { ...current, hiddenTypes: hidden.filter((t): t is string => typeof t === "string") }
          : current;
      },
    },
  ),
);
