import { SCREEN_IDS, type ScreenId } from "@/features/screens/screenIds";

/** The screen layout remembered across reloads: which dock screen is open, and the split view preference. */
export type ScreenLayout = {
  activeScreen: ScreenId | null;
  splitView: boolean;
};

export const DEFAULT_SCREEN_LAYOUT: ScreenLayout = { activeScreen: null, splitView: false };

export function isScreenId(value: unknown): value is ScreenId {
  return typeof value === "string" && (SCREEN_IDS as readonly string[]).includes(value);
}

/**
 * Restores a stored layout, keeping only valid values. A screen id that no longer exists (renamed or removed in a
 * later version) falls back to no open screen rather than breaking the shell.
 */
export function restoreScreenLayout(stored: unknown): ScreenLayout {
  if (typeof stored !== "object" || stored === null) return DEFAULT_SCREEN_LAYOUT;
  const s = stored as Record<string, unknown>;
  return {
    activeScreen: isScreenId(s.activeScreen) ? s.activeScreen : null,
    splitView: typeof s.splitView === "boolean" ? s.splitView : DEFAULT_SCREEN_LAYOUT.splitView,
  };
}
