import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { DEFAULT_KEYBINDS, type KeybindAction, type Keybinds } from "@/config/keybinds";
import { normalizeKeybind, sanitizeKeybinds } from "@/lib/keybinds";

type KeybindsState = {
  binds: Keybinds;

  /** Sets a bind; ignores keys the host won't press. Returns whether it was applied. */
  setBind: (action: KeybindAction, key: string) => boolean;
  reset: () => void;
};

/** Keys the host presses for game actions, persisted in localStorage. Read with `getState()` at press time. */
export const useKeybindsStore = create<KeybindsState>()(
  persist(
    (set) => ({
      binds: DEFAULT_KEYBINDS,

      setBind: (action, key) => {
        const normalized = normalizeKeybind(key);
        if (!normalized) return false;
        set((s) => ({ binds: { ...s.binds, [action]: normalized } }));
        return true;
      },
      reset: () => set({ binds: DEFAULT_KEYBINDS }),
    }),
    {
      name: "fi.keybinds",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ binds: s.binds }),
      merge: (persisted, current) => ({
        ...current,
        binds: sanitizeKeybinds((persisted as Partial<KeybindsState> | undefined)?.binds),
      }),
    },
  ),
);
