import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { Landmark } from "@/config/landmarks";
import type { ImagePoint } from "@/lib/map/calibration";

/** Where a GPS route goes: a pin the player dropped, or a predefined landmark (`config/landmarks.ts`). */
export type NavDestination = {
  /** New for every dropped pin, so picking another spot always finds a new route. */
  id: string;
  name: string;
  kind: "pin" | "landmark";
  /** In map image pixels. */
  image: ImagePoint;
};

/**
 * What the route finder is doing for the current destination (see `NavigationEngine`):
 * - `idle`: no destination
 * - `loading`: loading the road network
 * - `no-position`: waiting for the car's position (game not running or paused, or the map isn't calibrated)
 * - `ready`: `route` is the way ahead
 * - `no-route`: the destination can't be reached by road
 * - `unavailable`: the map has no road network, or it failed to load
 */
export type RouteStatus = "idle" | "loading" | "no-position" | "ready" | "no-route" | "unavailable";

export type NavRoute = {
  destinationId: string;
  /** The part still ahead of the car, in map image pixels. */
  points: ImagePoint[];
  /** Along the road, from the car to the end of the route. */
  remainingM: number;
};

type NavigationState = {
  /** Picked on the expanded map, not started yet: its route is a preview. Cleared when that map closes. */
  selected: NavDestination | null;
  /** Being navigated to (survives a reload). */
  active: NavDestination | null;
  /** Route to `selected ?? active`, kept up to date as the car drives. */
  route: NavRoute | null;
  status: RouteStatus;

  selectPin: (image: ImagePoint) => void;
  selectLandmark: (landmark: Landmark) => void;
  clearSelection: () => void;
  /** Navigates to the selected destination. */
  start: () => void;
  stop: () => void;
  setRoute: (status: RouteStatus, route?: NavRoute | null) => void;
};

/** The destination routes are found for: the one being picked, else the one being navigated to. */
export const selectRouteTarget = (s: NavigationState) => s.selected ?? s.active;

let pinCounter = 0;

/** GPS navigation state. The route itself is found and tracked by `features/navigation/NavigationEngine`. */
export const useNavigationStore = create<NavigationState>()(
  persist(
    (set) => ({
      selected: null,
      active: null,
      route: null,
      status: "idle",

      selectPin: (image) =>
        set({ selected: { id: `pin-${Date.now()}-${++pinCounter}`, name: "Dropped pin", kind: "pin", image } }),
      selectLandmark: (landmark) =>
        set({ selected: { id: `landmark-${landmark.id}`, name: landmark.name, kind: "landmark", image: landmark.image } }),
      clearSelection: () => set({ selected: null }),
      start: () => set((s) => (s.selected ? { active: s.selected, selected: null } : {})),
      stop: () => set({ active: null }),
      setRoute: (status, route = null) => set({ status, route }),
    }),
    {
      name: "fi.navigation",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ active: s.active }),
      merge: (persisted, current) => {
        const active = (persisted as { active?: unknown } | null)?.active;
        return { ...current, active: isDestination(active) ? active : null };
      },
    },
  ),
);

function isDestination(value: unknown): value is NavDestination {
  const d = value as Partial<NavDestination> | null;
  return (
    !!d &&
    typeof d.id === "string" &&
    typeof d.name === "string" &&
    (d.kind === "pin" || d.kind === "landmark") &&
    Number.isFinite(d.image?.x) &&
    Number.isFinite(d.image?.y)
  );
}
