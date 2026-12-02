import { DEFAULT_KEYBINDS, KEYBIND_ACTIONS, type KeybindAction, type Keybinds } from "@/config/keybinds";

const ALLOWED_KEY = /^[a-z0-9]$/;

/** The key in the host's canonical form (one lower-case letter or digit), or null if the host won't press it. */
export function normalizeKeybind(key: unknown): string | null {
  if (typeof key !== "string") return null;
  const lower = key.trim().toLowerCase();
  return ALLOWED_KEY.test(lower) ? lower : null;
}

/** Valid persisted binds over the defaults; anything missing or invalid falls back to its default. */
export function sanitizeKeybinds(value: unknown): Keybinds {
  const source = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const result = { ...DEFAULT_KEYBINDS };
  for (const action of KEYBIND_ACTIONS) {
    const key = normalizeKeybind(source[action]);
    if (key) result[action] = key;
  }
  return result;
}

/** Actions that share their key with another action (a shared key would press both in game). */
export function conflictingActions(binds: Keybinds): Set<KeybindAction> {
  const conflicts = new Set<KeybindAction>();
  for (const a of KEYBIND_ACTIONS) {
    for (const b of KEYBIND_ACTIONS) {
      if (a !== b && binds[a] === binds[b]) conflicts.add(a);
    }
  }
  return conflicts;
}
