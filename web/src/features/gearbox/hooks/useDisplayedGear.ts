import { useEffect, useRef, useState } from "react";

import { createGearDisplayFilter } from "@/features/gearbox/lib/gearChange";
import { useTelemetryStore } from "@/stores/telemetryStore";

type TelemetryState = ReturnType<typeof useTelemetryStore.getState>;
type DisplayFilter = ReturnType<typeof createGearDisplayFilter>;

/** Raw gear while racing, undefined in menus or without data. */
const readGear = (s: TelemetryState) => (s.packet?.isRaceOn ? s.packet.gear : undefined);

/**
 * The gear for the selector to show: like telemetry, except neutral appears only after it has lasted
 * 300 ms, so the N between two gears during a normal shift doesn't make the knob jump. With
 * `holdNeutral` (while a drag-initiated gear change runs) neutral isn't shown at all.
 */
export function useDisplayedGear(holdNeutral = false): number | undefined {
  const [gear, setGear] = useState(() => readGear(useTelemetryStore.getState()));
  const holdRef = useRef(holdNeutral);
  const filterRef = useRef<DisplayFilter | null>(null);

  useEffect(() => {
    const filter = createGearDisplayFilter(setGear);
    filterRef.current = filter;
    const push = (s: TelemetryState) => filter.update(readGear(s), holdRef.current);
    push(useTelemetryStore.getState());
    const unsubscribe = useTelemetryStore.subscribe(push);
    return () => {
      unsubscribe();
      filter.dispose();
      filterRef.current = null;
    };
  }, []);

  useEffect(() => {
    holdRef.current = holdNeutral;
    // Re-evaluate now: ending the hold while in neutral starts the 300 ms delay.
    filterRef.current?.update(readGear(useTelemetryStore.getState()), holdNeutral);
  }, [holdNeutral]);

  return gear;
}
