/**
 * Keys the host presses for the auto gearbox. They must match the game's manual shifting binds
 * (Forza Horizon defaults: E = shift up, Q = shift down).
 * Hard-coded for now; a keybind screen will make them configurable.
 * The host relays only single letters and digits.
 */
export const GEARBOX_KEYBINDS = {
  upshift: "e",
  downshift: "q",
} as const;
