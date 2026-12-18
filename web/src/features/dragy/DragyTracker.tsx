import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useMatch } from "react-router";
import { toast } from "sonner";

import { DASHBOARD_PATH } from "@/app/routes";
import { INITIAL_DRAGY_STATE, stepDragy, type DragySample } from "@/features/dragy/lib/dragyRun";
import { dueCandidates, isRecord, statsForRating, type RecordCandidate } from "@/features/dragy/lib/records";
import { carQueryOptions, useSaveCarStatsMutation } from "@/hooks/queries";
import { useDragyStore } from "@/stores/dragyStore";
import { onTelemetryPacket } from "@/lib/telemetry/packetListeners";
import { useUiStore } from "@/stores/uiStore";
import type { TelemetryPacket } from "@/types/telemetry";

/** How often due saves are checked. Independent of telemetry, so a save also happens while the game is paused. */
const SAVE_CHECK_MS = 100;

function sampleFromPacket(packet: TelemetryPacket): DragySample {
  return {
    t: packet.timestampMs / 1000,
    clock: performance.now() / 1000,
    // The sled format has no speed field: use the velocity vector's length.
    speed: packet.speed ?? Math.hypot(packet.velocityX, packet.velocityY, packet.velocityZ),
    ordinal: packet.carOrdinal,
    rating: packet.carPerformanceIndex,
    live: packet.isRaceOn,
  };
}

/**
 * Headless Dragy timer, mounted at the app root (like `AutoGearbox`) but active only while the Dragy screen is open
 * on the dashboard (also in split view; not behind another page such as an instrument cluster): nothing is timed or saved otherwise, and closing the screen drops the current run and any
 * save still counting down. While active it steps the run with every telemetry packet (uncoalesced, so timing also
 * works in a background tab), copies it to `dragyStore` once per animation frame for display, and `SAVE_AFTER_S`
 * after a result is set saves it if it beats the car's best at its rating. The best is fetched fresh right before
 * saving, so a record saved from another screen is respected.
 */
export function DragyTracker() {
  const dragyOpen = useUiStore((s) => s.activeScreen === "dragy");
  const onDashboard = useMatch(DASHBOARD_PATH) !== null;
  const enabled = dragyOpen && onDashboard;
  const queryClient = useQueryClient();
  const { mutateAsync } = useSaveCarStatsMutation();
  const saveRef = useRef(mutateAsync);

  useEffect(() => {
    saveRef.current = mutateAsync;
  }, [mutateAsync]);

  useEffect(() => {
    if (!enabled) return;
    // The live state; the store gets a copy per animation frame (frames stop in background tabs, packets don't).
    // Every opening of the screen starts fresh: a run needs a standstill seen while the screen is open.
    let tracker = INITIAL_DRAGY_STATE;
    let active = true;
    let frame = 0;
    const flush = () => {
      frame = 0;
      useDragyStore.getState().setTracker(tracker);
    };
    const offPackets = onTelemetryPacket((packet) => {
      const next = stepDragy(tracker, sampleFromPacket(packet));
      if (next === tracker) return;
      tracker = next;
      if (!frame) frame = requestAnimationFrame(flush);
    });

    const save = async (ordinal: number, rating: number, runId: number, due: RecordCandidate[]) => {
      const { setSave } = useDragyStore.getState();
      // After the screen closed its state is gone: nothing to mark (a request already sent still completes).
      const mark = (list: RecordCandidate[], status: "saving" | "saved" | "not-record" | "error") => {
        if (active) list.forEach((c) => setSave(c.kind, { runId, mark: c.mark, status }));
      };
      try {
        const car = await queryClient.fetchQuery({
          ...carQueryOptions(ordinal),
          staleTime: 0,
        });
        const best = statsForRating(car.stats, rating);
        if (!active) return; // closed while fetching: don't save
        const records = due.filter((c) => isRecord(c, best));
        mark(
          due.filter((c) => !records.includes(c)),
          "not-record",
        );
        if (records.length === 0) return;
        mark(records, "saving");
        await saveRef.current({
          ordinal,
          rating,
          stats: Object.assign({}, ...records.map((c) => c.update)),
        });
        mark(records, "saved");
      } catch {
        mark(due, "error");
        toast.error("Could not save the Dragy record", {
          id: "dragy-save-error",
          description: "The host app's car database could not be reached.",
        });
      }
    };

    const timer = window.setInterval(() => {
      const { saves, setSave } = useDragyStore.getState();
      const run = tracker.run;
      if (!run) return;
      const due = dueCandidates(run, saves, performance.now() / 1000);
      if (due.length === 0) return;
      // Not "saving" yet: whether these are records is only known after the fresh fetch (see indicatorFor).
      for (const c of due) setSave(c.kind, { runId: run.id, mark: c.mark, status: "checking" });
      void save(run.ordinal, run.rating, run.id, due);
    }, SAVE_CHECK_MS);
    return () => {
      active = false;
      offPackets();
      cancelAnimationFrame(frame);
      window.clearInterval(timer);
      useDragyStore.getState().clear();
    };
  }, [enabled, queryClient]);

  return null;
}
