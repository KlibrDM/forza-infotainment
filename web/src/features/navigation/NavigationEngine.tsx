import { useEffect } from "react";
import { toast } from "sonner";

import { MAP_CONFIG } from "@/config/map";
import { useMapProjection } from "@/features/map/hooks/useMapProjection";
import { useRoadGraphQuery } from "@/hooks/queries";
import { pixelsPerMetre, type ImagePoint } from "@/lib/map/calibration";
import { findRoute } from "@/lib/navigation/findRoute";
import {
  missedCrossings,
  remainingPoints,
  startTracking,
  trackPosition,
  type TrackerOptions,
  type TrackerState,
} from "@/lib/navigation/routeTracker";
import { selectRouteTarget, useNavigationStore } from "@/stores/navigationStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

/** Position updates are handled at most this often: plenty for a route line, and cheap. */
const UPDATE_MS = 200;
/** Further than this from the route (sideways) counts as off it. Road data and car can be a few metres apart. */
const OFF_ROUTE_M = 35;
/** Off the route this long finds a new route from where the car is. */
const OFF_ROUTE_MS = 2_000;
const MIN_REROUTE_INTERVAL_MS = 3_000;
/** Within this of the route's end (along the road) the car has arrived. */
const ARRIVE_M = 30;
/** How far ahead the car may be found on the route per update: covers ~1 s at any speed, and a short game pause. */
const LOOK_AHEAD_M = 600;
/**
 * Leaving the route this close to a crossing it turns at (one that may be a bridge) means the turn wasn't there to
 * take, or the player chose not to: the new routes for this destination avoid that crossing.
 */
const MISSED_CROSSING_M = 60;

/**
 * Headless GPS service, mounted at the app root so the route keeps up while screens, menus and the expanded map
 * open and close. For the destination being picked or navigated to (`selectRouteTarget`), it finds a route along the
 * roads from the car, publishes only the part still ahead as the car drives, finds a new route when the car leaves
 * it, and ends navigation on arrival. Previews (a picked destination not started yet) are tracked the same way but
 * never end on their own.
 */
export function NavigationEngine() {
  const enabled = useSettingsStore((s) => s.gpsNavigation);
  const storedTarget = useNavigationStore(selectRouteTarget);
  // Switched off in Settings → Features: no route, and no road data loaded.
  const target = enabled ? storedTarget : null;
  const setRoute = useNavigationStore((s) => s.setRoute);
  const projection = useMapProjection();
  const roads = useRoadGraphQuery({ enabled: target !== null });
  const graph = roads.data;
  const targetId = target?.id;

  useEffect(() => {
    // Read the destination itself from the store: the effect only restarts when its id changes (picking a spot, or
    // starting navigation to the picked one, which keeps its id and so its route).
    const destination = enabled ? selectRouteTarget(useNavigationStore.getState()) : null;
    if (!destination || destination.id !== targetId) {
      setRoute("idle");
      return;
    }
    if (!MAP_CONFIG.roadsUrl || roads.isError) {
      setRoute("unavailable");
      return;
    }
    if (!graph) {
      setRoute("loading");
      return;
    }
    const transform = projection.result?.transform;
    const pxPerM = transform ? pixelsPerMetre(transform) : 0;
    const options: TrackerOptions = {
      offRoutePx: OFF_ROUTE_M * pxPerM,
      offRouteMs: OFF_ROUTE_MS,
      minRerouteIntervalMs: MIN_REROUTE_INTERVAL_MS,
      arrivePx: ARRIVE_M * pxPerM,
      lookAheadPx: LOOK_AHEAD_M * pxPerM,
    };

    const crossingPoints = graph.crossings.map((c) => c.point);
    let tracker: TrackerState | null = null;
    /** Crossings the car went past instead of turning, for this destination (see `MISSED_CROSSING_M`). */
    const avoidCrossings = new Set<number>();
    let lastUpdate = -Infinity;
    let noRoute = false;

    const carPosition = (): ImagePoint | null => {
      const packet = useTelemetryStore.getState().packet;
      // Paused packets are zeroed: no position then.
      if (!packet?.isRaceOn || packet.positionX === undefined || packet.positionZ === undefined) return null;
      return projection.project({ x: packet.positionX, z: packet.positionZ });
    };
    let published = -1;
    const publish = (state: TrackerState) => {
      // Standing still: nothing to redraw.
      if (Math.abs(state.progress.remaining - published) < 0.25) return;
      published = state.progress.remaining;
      setRoute("ready", {
        destinationId: destination.id,
        points: remainingPoints(state.route, state.progress),
        remainingM: state.progress.remaining / pxPerM,
      });
    };
    const route = (car: ImagePoint, now: number) => {
      const found = findRoute(graph, car, destination.image, { avoidCrossings });
      if (!found) {
        noRoute = true;
        tracker = null;
        setRoute("no-route");
        return;
      }
      tracker = startTracking(found, car, now);
      published = -1;
      publish(tracker);
    };

    const update = () => {
      const now = performance.now();
      if (now - lastUpdate < UPDATE_MS) return;
      lastUpdate = now;
      if (noRoute) return;
      const car = carPosition();
      if (!car) {
        // Keep showing a route already found while the game is paused.
        if (!tracker) setRoute("no-position");
        return;
      }
      if (!tracker) {
        route(car, now);
        return;
      }
      const step = trackPosition(tracker, car, now, options);
      tracker = step.state;
      if (step.event === "reroute") {
        for (const c of missedCrossings(tracker, crossingPoints, MISSED_CROSSING_M * pxPerM)) avoidCrossings.add(c);
        route(car, now);
      } else if (step.event === "arrived" && useNavigationStore.getState().active?.id === destination.id) {
        toast.success(destination.kind === "pin" ? "You have arrived" : `You have arrived at ${destination.name}`, {
          id: "navigation-arrived",
        });
        useNavigationStore.getState().stop();
      } else {
        publish(tracker);
      }
    };

    update();
    return useTelemetryStore.subscribe((state, previous) => {
      if (state.packet !== previous.packet) update();
    });
  }, [enabled, targetId, graph, roads.isError, projection, setRoute]);

  return null;
}
