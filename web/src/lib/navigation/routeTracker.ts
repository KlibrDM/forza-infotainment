import type { ImagePoint } from "@/lib/map/calibration";
import type { Route } from "@/lib/navigation/findRoute";
import { closestOnSegment, distance } from "@/lib/navigation/geometry";

/** Where the car is along a route. */
export type RouteProgress = {
  /** The car is on the piece from `route.points[index]` to `route.points[index + 1]`. */
  index: number;
  /** Closest point on the route to the car. */
  point: ImagePoint;
  /** From the car to `point`, in pixels. */
  offset: number;
  /** Along the route from `point` to its end, in pixels. */
  remaining: number;
};

/** The route's start, before the car has moved. */
export const routeStart = (route: Route): RouteProgress => ({
  index: 0,
  point: route.points[0],
  offset: 0,
  remaining: route.length,
});

/**
 * Locates the car on the route, only searching forward from the last known progress (up to `lookAheadPx` along the
 * route), so the progress never jumps back, or ahead to where a winding route passes close to itself.
 */
export function locateOnRoute(route: Route, car: ImagePoint, previous: RouteProgress, lookAheadPx: number): RouteProgress {
  const { points, cumulative } = route;
  const startAlong = route.length - previous.remaining;
  let best: RouteProgress | null = null;
  for (let i = previous.index; i + 1 < points.length; i++) {
    if (cumulative[i] > startAlong + lookAheadPx) break;
    // On the piece the car was last on, only its part from that progress onwards.
    const from = i === previous.index ? previous.point : points[i];
    const fromAlong = i === previous.index ? startAlong : cumulative[i];
    const hit = closestOnSegment(car, from, points[i + 1]);
    const along = fromAlong + (cumulative[i + 1] - fromAlong) * hit.t;
    if (!best || hit.distance < best.offset) {
      best = { index: i, point: hit.point, offset: hit.distance, remaining: route.length - along };
    }
  }
  if (best) return best;
  // Only the last point is left (or the route is a single point).
  const last = points[points.length - 1];
  return { index: Math.max(0, points.length - 2), point: last, offset: distance(car, last), remaining: 0 };
}

/** The part of the route still ahead of the car: from its closest point to the end. */
export function remainingPoints(route: Route, progress: RouteProgress): ImagePoint[] {
  return [progress.point, ...route.points.slice(progress.index + 1)];
}

export type TrackerOptions = {
  /** Further than this from the route counts as off the route (pixels). */
  offRoutePx: number;
  /** Off the route for this long (ms) asks for a new route. */
  offRouteMs: number;
  /** At most one new route this often (ms), so a car stuck off the road doesn't search every update. */
  minRerouteIntervalMs: number;
  /** Within this of the route's end (pixels, along it) is arrival. */
  arrivePx: number;
  /** How far ahead along the route the car may be found per update (pixels). */
  lookAheadPx: number;
};

export type TrackerState = {
  route: Route;
  progress: RouteProgress;
  /** When the car left the route, or null while it is on it. */
  offRouteSince: number | null;
  routedAt: number;
  /**
   * False until the car first reaches the route. A route starts on the road nearest the car, which may be some way
   * off when the car is off-road: driving towards that start is not "off the route".
   */
  joined: boolean;
  /** From the car to the route's start when it was found, in pixels. */
  approach: number;
};

export type TrackerEvent = "progress" | "reroute" | "arrived";

export const startTracking = (route: Route, car: ImagePoint, now: number): TrackerState => ({
  route,
  progress: routeStart(route),
  offRouteSince: null,
  routedAt: now,
  joined: false,
  approach: distance(car, route.points[0]),
});

/**
 * One position update: moves the progress along the route, and says when the car has arrived or has been off the
 * route long enough to need a new one (the caller finds it and calls `startTracking` again).
 */
export function trackPosition(
  state: TrackerState,
  car: ImagePoint,
  now: number,
  options: TrackerOptions,
): { state: TrackerState; event: TrackerEvent } {
  const progress = locateOnRoute(state.route, car, state.progress, options.lookAheadPx);
  const onRoute = progress.offset <= options.offRoutePx;

  if (onRoute) {
    const next = { ...state, progress, offRouteSince: null, joined: true };
    return { state: next, event: progress.remaining <= options.arrivePx ? "arrived" : "progress" };
  }
  // Still heading for the route's start (no closer than when the route was found, give or take): wait for it.
  if (!state.joined && distance(car, state.route.points[0]) <= state.approach + options.offRoutePx) {
    return { state: { ...state, offRouteSince: null }, event: "progress" };
  }
  // Off the route: keep the last good progress, so the line doesn't jump to a far-away point.
  const offRouteSince = state.offRouteSince ?? now;
  const next = { ...state, offRouteSince };
  const reroute = now - offRouteSince >= options.offRouteMs && now - state.routedAt >= options.minRerouteIntervalMs;
  return { state: next, event: reroute ? "reroute" : "progress" };
}

/**
 * The unknown crossings (junction or bridge, see `RoadGraph.crossings`) where the car left the route: those the route
 * turns at within `radiusPx` of the last point the car was on it. When the route said to turn there and the car went
 * on instead, the crossing may well be a bridge, so the new route should not send the car back to it.
 */
export function missedCrossings(state: TrackerState, crossingPoints: readonly ImagePoint[], radiusPx: number): number[] {
  return state.route.crossings.filter((c) => distance(crossingPoints[c], state.progress.point) <= radiusPx);
}
