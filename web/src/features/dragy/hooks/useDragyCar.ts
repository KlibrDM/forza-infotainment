import { useShallow } from "zustand/react/shallow";

import { useDragyStore } from "@/stores/dragyStore";

/**
 * The car the Dragy screen is about: the run's car, else the last car seen driving (kept while the game is paused).
 * `ordinal` is 0 before any live telemetry.
 */
export function useDragyCar(): { ordinal: number; rating: number } {
  return useDragyStore(
    useShallow((s) => {
      const car = s.tracker.run ?? s.tracker.car;
      return { ordinal: car?.ordinal ?? 0, rating: car?.rating ?? 0 };
    }),
  );
}
