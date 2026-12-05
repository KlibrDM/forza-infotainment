/**
 * Game actions the host can press keys for, with their defaults. The keys must match the game's own binds
 * (Forza Horizon defaults: E = shift up, Q = shift down; G for the convertible roof / track / drift mode is assumed, not
 * confirmed for FH6).
 * Users change them in Settings → Keybinds (`keybindsStore`). The host relays only single letters and digits.
 */
export const KEYBIND_ACTIONS = ["shiftUp", "shiftDown", "toggleConvertible"] as const;

export type KeybindAction = (typeof KEYBIND_ACTIONS)[number];
export type Keybinds = Record<KeybindAction, string>;

export const DEFAULT_KEYBINDS: Keybinds = {
  shiftUp: "e",
  shiftDown: "q",
  toggleConvertible: "g",
};

export const KEYBIND_INFO: Record<KeybindAction, { title: string; description: string }> = {
  shiftUp: { title: "Shift up", description: "Used by the auto gearbox and the gear selector" },
  shiftDown: { title: "Shift down", description: "Used by the auto gearbox and the gear selector" },
  toggleConvertible: {
    title: "Toggle convertible",
    description: "Opens or closes the roof, or switches track or drift mode (the button at the bottom of the gear rail)",
  },
};
