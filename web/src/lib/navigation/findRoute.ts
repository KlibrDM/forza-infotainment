import type { ImagePoint } from "@/lib/map/calibration";
import { distance } from "@/lib/navigation/geometry";
import { MinHeap } from "@/lib/navigation/minHeap";
import { nodePoint, snapToRoad, type RoadGraph, type RoadSnap } from "@/lib/navigation/roadGraph";

/** A route along the roads, in map image pixels. */
export type Route = {
  /** From the start's nearest road point to the destination's nearest road point. */
  points: ImagePoint[];
  /** Distance along `points` from the first point, per point (same length as `points`). */
  cumulative: number[];
  /** Total length in pixels. */
  length: number;
  /** Unknown crossings (junction or bridge, `RoadGraph.crossings`) the route turns at, by index. */
  crossings: number[];
};

export type RouteOptions = {
  /** Points further than this from any road get no route (pixels). */
  maxSnapPx?: number;
  /** Unknown crossings (indices into `RoadGraph.crossings`) not to turn at. */
  avoidCrossings?: ReadonlySet<number>;
};

export function makeRoute(points: ImagePoint[], crossings: number[] = []): Route {
  const cumulative = [0];
  for (let i = 1; i < points.length; i++) cumulative.push(cumulative[i - 1] + distance(points[i - 1], points[i]));
  return { points, cumulative, length: cumulative[cumulative.length - 1] ?? 0, crossings };
}

/**
 * Shortest route over the road graph (A*, straight-line distance as the estimate) from the road point nearest `from`
 * to the road point nearest `to`. Null when either point is too far from any road or the two can't be connected.
 */
export function findRoute(graph: RoadGraph, from: ImagePoint, to: ImagePoint, options: RouteOptions = {}): Route | null {
  const start = snapToRoad(graph, from, options.maxSnapPx);
  const goal = snapToRoad(graph, to, options.maxSnapPx);
  if (!start || !goal) return null;
  return routeBetween(graph, start, goal, options.avoidCrossings);
}

/** Route between two road points (see `snapToRoad`). */
export function routeBetween(
  graph: RoadGraph,
  start: RoadSnap,
  goal: RoadSnap,
  avoidCrossings: ReadonlySet<number> = new Set(),
): Route | null {
  const n = graph.nodeCount;
  const START = n;
  const GOAL = n + 1;
  const pointOf = (node: number) => (node === START ? start.point : node === GOAL ? goal.point : nodePoint(graph, node));

  // The start and goal sit inside drivable pieces: link them to both ends of their piece.
  const pieceEnds = (snap: RoadSnap) => {
    const a = graph.edgeA[snap.edge];
    const b = graph.edgeB[snap.edge];
    return [
      { node: a, cost: distance(snap.point, nodePoint(graph, a)) },
      { node: b, cost: distance(snap.point, nodePoint(graph, b)) },
    ];
  };
  const startLinks = pieceEnds(start);
  const goalLinks = pieceEnds(goal);

  const best = new Float64Array(n + 2).fill(Infinity);
  const from = new Int32Array(n + 2).fill(-1);
  /** The unknown crossing taken to reach each node, else -1. */
  const via = new Int32Array(n + 2).fill(-1);
  const done = new Uint8Array(n + 2);
  const heap = new MinHeap();
  const estimate = (node: number) => distance(pointOf(node), goal.point);

  best[START] = 0;
  heap.push(START, estimate(START));
  const relax = (u: number, v: number, cost: number, crossing = -1) => {
    const g = best[u] + cost;
    if (g < best[v]) {
      best[v] = g;
      from[v] = u;
      via[v] = crossing;
      heap.push(v, g + estimate(v));
    }
  };

  for (;;) {
    const u = heap.pop();
    if (u === undefined) return null;
    if (done[u]) continue;
    done[u] = 1;
    if (u === GOAL) break;
    if (u === START) {
      for (const link of startLinks) relax(u, link.node, link.cost);
      // Start and goal on the same piece: drive straight along it.
      if (start.edge === goal.edge) relax(u, GOAL, distance(start.point, goal.point));
      continue;
    }
    for (let i = graph.offsets[u]; i < graph.offsets[u + 1]; i++) {
      const crossing = graph.linkCrossing[i];
      if (crossing >= 0 && avoidCrossings.has(crossing)) continue;
      relax(u, graph.targets[i], graph.costs[i], crossing);
    }
    for (const link of goalLinks) if (link.node === u) relax(u, GOAL, link.cost);
  }

  const nodes: number[] = [];
  const crossings: number[] = [];
  for (let v = GOAL; v !== -1; v = from[v]) {
    nodes.push(v);
    if (via[v] >= 0) crossings.push(via[v]);
  }
  nodes.reverse();
  crossings.reverse();
  const points: ImagePoint[] = [];
  for (const node of nodes) {
    const p = pointOf(node);
    const last = points[points.length - 1];
    // Crossings and bridged gaps of zero length put two nodes on one spot: keep one.
    if (!last || distance(last, p) > 1e-6) points.push(p);
  }
  if (points.length === 1) points.push({ ...points[0] });
  return makeRoute(points, crossings);
}
