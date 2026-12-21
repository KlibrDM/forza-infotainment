import { describe, expect, it } from "vitest";

import type { ImagePoint } from "@/lib/map/calibration";
import { findRoute } from "@/lib/navigation/findRoute";
import { MinHeap } from "@/lib/navigation/minHeap";
import { buildRoadGraph, DEFAULT_ROAD_GRAPH_OPTIONS, snapToRoad } from "@/lib/navigation/roadGraph";
import { decodeRoadFile } from "@/lib/navigation/roadNetwork";
import roadFileText from "../../../public/maps/roads.json?raw";

const p = (x: number, y: number): ImagePoint => ({ x, y });
/** A straight road from a to b with a point every `step` px, like the real data (about 7.5 px apart). */
const road = (a: ImagePoint, b: ImagePoint, step = 8): ImagePoint[] => {
  const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / step));
  return Array.from({ length: n + 1 }, (_, i) => p(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n));
};

describe("MinHeap", () => {
  it("pops items in key order", () => {
    const heap = new MinHeap();
    [5, 1, 4, 2, 3, 0].forEach((key, i) => heap.push(i, key));
    const order: number[] = [];
    for (let item = heap.pop(); item !== undefined; item = heap.pop()) order.push(item);
    expect(order).toEqual([5, 1, 3, 4, 2, 0]);
  });
});

describe("decodeRoadFile", () => {
  it("decodes delta-encoded roads in 1/scale pixels", () => {
    const network = decodeRoadFile({ version: 1, mapId: "m", width: 10, height: 10, scale: 2, roads: [[2, 4, 2, 0, 0, -2]] });
    expect(network.mapId).toBe("m");
    expect(network.roads).toEqual([[p(1, 2), p(2, 2), p(2, 1)]]);
  });

  it("rejects files it doesn't understand", () => {
    expect(() => decodeRoadFile({ version: 2 })).toThrow();
    expect(() => decodeRoadFile({ version: 1, mapId: "m", scale: 1, roads: [[1, 2, 3]] })).toThrow();
    expect(() => decodeRoadFile(null)).toThrow();
  });
});

describe("buildRoadGraph and findRoute", () => {
  it("routes along a road between the points nearest the start and the destination", () => {
    const graph = buildRoadGraph([road(p(0, 0), p(200, 0))]);
    const route = findRoute(graph, p(20, 10), p(150, -5))!;
    expect(route.points[0]).toEqual(p(20, 0));
    expect(route.points[route.points.length - 1]).toEqual(p(150, 0));
    expect(route.length).toBeCloseTo(130);
  });

  it("drives across a small gap where a road stops short of the road it joins", () => {
    // A T junction whose side road ends 6 px before the main road.
    const graph = buildRoadGraph([road(p(0, 0), p(200, 0)), road(p(100, 6), p(100, 200))]);
    const route = findRoute(graph, p(0, 0), p(100, 200))!;
    expect(route).not.toBeNull();
    expect(route.points).toContainEqual(p(100, 0));
    // 100 along the main road, the 6 px gap (costed higher but still driven) and 194 down the side road.
    expect(route.length).toBeCloseTo(300);
  });

  it("joins a road end that overshoots the road it meets", () => {
    const graph = buildRoadGraph([road(p(0, 0), p(200, 0)), road(p(100, -4), p(100, 200))]);
    expect(findRoute(graph, p(0, 0), p(100, 200))).not.toBeNull();
  });

  it("does not bridge gaps wider than the dead-end limit", () => {
    const gap = DEFAULT_ROAD_GRAPH_OPTIONS.deadEndGapPx + 10;
    const graph = buildRoadGraph([road(p(0, 0), p(200, 0)), road(p(100, gap), p(100, 200))]);
    expect(findRoute(graph, p(0, 0), p(100, 200))).toBeNull();
  });

  it("lets dead ends bridge a wider gap than other road ends", () => {
    const gap = (DEFAULT_ROAD_GRAPH_OPTIONS.gapPx + DEFAULT_ROAD_GRAPH_OPTIONS.deadEndGapPx) / 2;
    const graph = buildRoadGraph([road(p(0, 0), p(200, 0)), road(p(100, gap), p(100, 200))]);
    expect(findRoute(graph, p(0, 0), p(100, 200))).not.toBeNull();
  });

  it("uses a mid-road crossing (maybe a bridge) only when it saves more than the crossing penalty", () => {
    const { crossingPenaltyPx } = DEFAULT_ROAD_GRAPH_OPTIONS;
    // Two long roads crossing in a plus at (100, 100), far from their ends.
    const plus = [road(p(0, 100), p(200, 100)), road(p(100, 0), p(100, 200))];
    const crossing = p(100, 100);
    expect(findRoute(buildRoadGraph(plus), p(0, 100), p(100, 0))!.points).toContainEqual(crossing);

    // A ring road as long as the way through the crossing: no penalty, so it wins.
    const shortRing = [...road(p(0, 100), p(0, 0)), ...road(p(0, 0), p(100, 0)).slice(1)];
    const viaShortRing = findRoute(buildRoadGraph([...plus, shortRing]), p(0, 100), p(100, 0))!;
    expect(viaShortRing.points).not.toContainEqual(crossing);
    expect(viaShortRing.length).toBeCloseTo(200);

    // A ring more than the penalty longer: the crossing wins.
    const detour = 30 + crossingPenaltyPx / 2;
    const longRing = [
      ...road(p(0, 100), p(0, -detour)),
      ...road(p(0, -detour), p(100, -detour)).slice(1),
      ...road(p(100, -detour), p(100, 0)).slice(1),
    ];
    expect(findRoute(buildRoadGraph([...plus, longRing]), p(0, 100), p(100, 0))!.points).toContainEqual(crossing);
  });

  it("treats one road drawn twice, weaving across itself, as one road", () => {
    // Two lines along the same road, one wobbling 2 px either side of the other, so they cross several times.
    const straight = road(p(0, 0), p(200, 0));
    const weaving = Array.from({ length: 26 }, (_, i) => p(i * 8, i % 2 ? 2 : -2));
    const graph = buildRoadGraph([straight, weaving]);
    expect(graph.crossings).toEqual([]);
    // Switching lines costs nothing: from one line's start to the other's end is the plain distance.
    expect(findRoute(graph, p(0, 0), p(200, 2))!.length).toBeLessThan(215);
  });

  it("lists crossings that may be bridges, reports those a route turns at, and can avoid them", () => {
    const plus = [road(p(0, 100), p(200, 100)), road(p(100, 0), p(100, 200))];
    const ring = [
      ...road(p(0, 100), p(0, -200)),
      ...road(p(0, -200), p(100, -200)).slice(1),
      ...road(p(100, -200), p(100, 0)).slice(1),
    ];
    const graph = buildRoadGraph([...plus, ring]);
    expect(graph.crossings).toEqual([{ point: p(100, 100) }]);

    const turning = findRoute(graph, p(0, 100), p(100, 0))!;
    expect(turning.crossings).toEqual([0]);
    expect(turning.length).toBeCloseTo(200);
    // Going straight on through the crossing doesn't turn at it.
    expect(findRoute(graph, p(0, 100), p(200, 100))!.crossings).toEqual([]);

    const avoiding = findRoute(graph, p(0, 100), p(100, 0), { avoidCrossings: new Set([0]) })!;
    expect(avoiding.crossings).toEqual([]);
    expect(avoiding.length).toBeCloseTo(600);
  });

  it("snaps to the nearest road and gives up past the limit", () => {
    const graph = buildRoadGraph([road(p(0, 0), p(100, 0))]);
    expect(snapToRoad(graph, p(50, 3))!.point).toEqual(p(50, 0));
    expect(snapToRoad(graph, p(50, 500))!.distance).toBeCloseTo(500);
    expect(snapToRoad(graph, p(50, 500), 100)).toBeNull();
  });

  it("routes across the real FH6 road network", () => {
    const network = decodeRoadFile(JSON.parse(roadFileText));
    const graph = buildRoadGraph(network.roads);
    // From the far west of the island to the far east: the whole network is connected once gaps are bridged.
    const west = network.roads.flat().reduce((a, b) => (b.x < a.x ? b : a));
    const east = network.roads.flat().reduce((a, b) => (b.x > a.x ? b : a));
    const route = findRoute(graph, west, east)!;
    expect(route).not.toBeNull();
    expect(route.length).toBeGreaterThan(Math.hypot(east.x - west.x, east.y - west.y));
  });
});
