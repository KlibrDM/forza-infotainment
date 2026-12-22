import { describe, expect, it } from "vitest";

import type { ImagePoint } from "@/lib/map/calibration";
import { makeRoute } from "@/lib/navigation/findRoute";
import { locateOnRoute, missedCrossings, remainingPoints, routeStart, startTracking, trackPosition, type TrackerOptions } from "@/lib/navigation/routeTracker";

const p = (x: number, y: number): ImagePoint => ({ x, y });
// An L-shaped route: 100 px east, then 100 px south.
const route = makeRoute([p(0, 0), p(50, 0), p(100, 0), p(100, 50), p(100, 100)]);
const OPTIONS: TrackerOptions = { offRoutePx: 10, offRouteMs: 1000, minRerouteIntervalMs: 2000, arrivePx: 5, lookAheadPx: 400 };

describe("locateOnRoute", () => {
  it("finds the closest point ahead and what is left of the route", () => {
    const progress = locateOnRoute(route, p(70, 3), routeStart(route), 400);
    expect(progress.index).toBe(1);
    expect(progress.point).toEqual(p(70, 0));
    expect(progress.offset).toBeCloseTo(3);
    expect(progress.remaining).toBeCloseTo(130);
    expect(remainingPoints(route, progress)).toEqual([p(70, 0), p(100, 0), p(100, 50), p(100, 100)]);
  });

  it("never moves back along the route", () => {
    const ahead = locateOnRoute(route, p(80, 0), routeStart(route), 400);
    const back = locateOnRoute(route, p(20, 0), ahead, 400);
    expect(back.point).toEqual(p(80, 0));
    expect(back.offset).toBeCloseTo(60);
  });

  it("only looks a limited distance ahead", () => {
    // Only the first piece (0-50) starts within 40 px, so the car is placed at its end, not at the route's end.
    const progress = locateOnRoute(route, p(100, 100), routeStart(route), 40);
    expect(progress.point).toEqual(p(50, 0));
    expect(progress.remaining).toBeCloseTo(150);
  });
});

describe("trackPosition", () => {
  it("follows the car along the route and reports arrival at its end", () => {
    let state = startTracking(route, p(0, 0), 0);
    let step = trackPosition(state, p(100, 40), 100, OPTIONS);
    expect(step.event).toBe("progress");
    expect(step.state.progress.remaining).toBeCloseTo(60);
    state = step.state;
    step = trackPosition(state, p(101, 97), 200, OPTIONS);
    expect(step.event).toBe("arrived");
  });

  it("asks for a new route only after the car has been off the route for a while", () => {
    let state = startTracking(route, p(0, 0), 0);
    state = trackPosition(state, p(50, 0), 500, OPTIONS).state;
    // Turns off the route.
    let step = trackPosition(state, p(50, 40), 2500, OPTIONS);
    expect(step.event).toBe("progress");
    // The line keeps the last good position instead of jumping.
    expect(step.state.progress.point).toEqual(p(50, 0));
    step = trackPosition(step.state, p(50, 60), 3400, OPTIONS);
    expect(step.event).toBe("progress");
    step = trackPosition(step.state, p(50, 80), 3600, OPTIONS);
    expect(step.event).toBe("reroute");
  });

  it("forgets a short trip off the route once the car is back on it", () => {
    let state = startTracking(route, p(0, 0), 0);
    state = trackPosition(state, p(50, 30), 5000, OPTIONS).state;
    state = trackPosition(state, p(60, 0), 5500, OPTIONS).state;
    expect(state.offRouteSince).toBeNull();
    expect(trackPosition(state, p(70, 30), 6000, OPTIONS).event).toBe("progress");
  });

  it("waits while an off-road car heads for the route's start", () => {
    // The car was 60 px from the road when the route was found.
    let state = startTracking(route, p(0, -60), 0);
    for (const [y, t] of [[-55, 3000], [-40, 6000], [-20, 9000]]) {
      const step = trackPosition(state, p(0, y), t, OPTIONS);
      expect(step.event).toBe("progress");
      state = step.state;
    }
    expect(state.joined).toBe(false);
    // Driving away instead counts as off the route.
    const away = trackPosition(state, p(0, -90), 10000, OPTIONS);
    expect(trackPosition(away.state, p(0, -95), 11500, OPTIONS).event).toBe("reroute");
  });
});

describe("missedCrossings", () => {
  it("names the crossings the route turns at near where the car left it", () => {
    // The route turns at crossing 1 (the corner at 100, 0); crossing 0 is elsewhere on the map.
    const withCrossings = makeRoute(route.points, [1]);
    const crossingPoints = [p(500, 500), p(100, 0)];
    let state = startTracking(withCrossings, p(0, 0), 0);
    state = trackPosition(state, p(95, 0), 100, OPTIONS).state;
    // The car carries straight on past the corner.
    state = trackPosition(state, p(140, 0), 300, OPTIONS).state;
    expect(missedCrossings(state, crossingPoints, 20)).toEqual([1]);
    // Leaving the route far from the corner misses nothing.
    const early = trackPosition(startTracking(withCrossings, p(0, 0), 0), p(20, 40), 100, OPTIONS).state;
    expect(missedCrossings(early, crossingPoints, 20)).toEqual([]);
  });
});
