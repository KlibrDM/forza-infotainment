import type { ImagePoint } from "@/lib/map/calibration";
import { closestOnSegment, distance, lerp, segmentCrossing } from "@/lib/navigation/geometry";
import { SpatialGrid } from "@/lib/navigation/spatialGrid";

/**
 * Routable graph built from road polylines (map image pixels).
 *
 * The road data is not a clean network: a road that joins another usually stops a few pixels short of it (or a little
 * past it) instead of sharing a point, so taken literally most junctions would be dead ends. The graph repairs that:
 *  - **Gaps:** each road end is joined to every other road within `gapPx` (at its closest point, splitting that road's
 *    segment there). The player can simply drive across such a gap. Ends that are still dead ends afterwards join the
 *    nearest road within the larger `deadEndGapPx`. Crossing a gap costs `gapCostFactor` times its length, so routes
 *    prefer real road where there is a choice.
 *  - **Crossings:** where two lines cross away from their ends, the 2D data can't say whether the roads meet or one
 *    passes over the other. Two cases are clear and cost nothing extra:
 *    - near a road's end (within `junctionEndPx` along it): a junction whose road end overshoots;
 *    - one road drawn twice (about a third of these crossings): two lines that run within `sameRoadPx` of each other
 *      for most of `sameRoadSpanPx` either side of the crossing, weaving across each other.
 *    Every other crossing is "unknown" (a junction or a bridge): turning there costs `crossingPenaltyPx`, so a route
 *    only uses it to save a real detour. They are listed in `crossings`, so a route can say which it uses and a
 *    search can avoid some (`findRoute`'s `avoidCrossings`), e.g. one the player just drove straight through.
 */
export type RoadGraphOptions = {
  gapPx: number;
  deadEndGapPx: number;
  gapCostFactor: number;
  crossingPenaltyPx: number;
  junctionEndPx: number;
  sameRoadPx: number;
  sameRoadSpanPx: number;
  sameRoadShare: number;
};


/** Tuned on the FH6 road data at 8192 px (about 0.37 px per metre): 12 px ≈ 32 m, 24 px ≈ 65 m. */
export const DEFAULT_ROAD_GRAPH_OPTIONS: RoadGraphOptions = {
  gapPx: 12,
  deadEndGapPx: 24,
  gapCostFactor: 1.5,
  // About 400 m: measured on the real network, routes are then at most a third longer than with every crossing at no
  // cost (95 % within 7 %), while a likely bridge is only taken for a large saving.
  crossingPenaltyPx: 150,
  junctionEndPx: 12,
  sameRoadPx: 5,
  sameRoadSpanPx: 40,
  sameRoadShare: 0.7,
};

export type RoadGraph = {
  nodeCount: number;
  xs: Float64Array;
  ys: Float64Array;
  /** Adjacency (compressed rows): node n's links are `targets[offsets[n] .. offsets[n + 1])` with matching `costs`. */
  offsets: Int32Array;
  targets: Int32Array;
  costs: Float64Array;
  /** Per link (like `targets`): the index into `crossings` for an unknown crossing, else -1. */
  linkCrossing: Int32Array;
  /** Crossings that may be a junction or a bridge (see `RoadGraphOptions`). */
  crossings: RoadCrossing[];
  /** Drivable road pieces (no gap or crossing links), node to node: what points snap onto. */
  edgeA: Int32Array;
  edgeB: Int32Array;
  edgeGrid: SpatialGrid;
};

/** A place where two roads cross away from their ends, and the data can't tell a junction from a bridge. */
export type RoadCrossing = {
  point: ImagePoint;
};

/** Where a point lands on the road network: on drivable piece `edge`, `t` of the way from its node A to node B. */
export type RoadSnap = {
  edge: number;
  t: number;
  point: ImagePoint;
  /** From the original point to `point`, in pixels. */
  distance: number;
};

const GRID_CELL_PX = 32;

type Split = { t: number; node: number };

export function buildRoadGraph(
  roads: readonly (readonly ImagePoint[])[],
  options: RoadGraphOptions = DEFAULT_ROAD_GRAPH_OPTIONS,
): RoadGraph {
  // ---- nodes: every road point
  const xs: number[] = [];
  const ys: number[] = [];
  const addNode = (p: ImagePoint) => {
    xs.push(p.x);
    ys.push(p.y);
    return xs.length - 1;
  };
  const point = (n: number): ImagePoint => ({ x: xs[n], y: ys[n] });

  const roadBase: number[] = [];
  /** Distance along each road at each of its points. */
  const along: number[][] = [];
  for (const road of roads) {
    roadBase.push(xs.length);
    const cumulative = [0];
    road.forEach((p, i) => {
      addNode(p);
      if (i > 0) cumulative.push(cumulative[i - 1] + distance(road[i - 1], p));
    });
    along.push(cumulative);
  }

  // ---- segments: consecutive points of one road
  const segRoad: number[] = [];
  const segIndex: number[] = [];
  const segmentGrid = new SpatialGrid(GRID_CELL_PX);
  roads.forEach((road, r) => {
    for (let i = 0; i + 1 < road.length; i++) {
      const a = road[i];
      const b = road[i + 1];
      const k = segRoad.length;
      segRoad.push(r);
      segIndex.push(i);
      segmentGrid.insert(k, Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y));
    }
  });
  const segA = (k: number) => roads[segRoad[k]][segIndex[k]];
  const segB = (k: number) => roads[segRoad[k]][segIndex[k] + 1];
  const segNode = (k: number, end: 0 | 1) => roadBase[segRoad[k]] + segIndex[k] + end;
  /** Distance along the segment's road to the point `t` of the way along the segment. */
  const alongAt = (k: number, t: number) => {
    const cumulative = along[segRoad[k]];
    const i = segIndex[k];
    return cumulative[i] + (cumulative[i + 1] - cumulative[i]) * t;
  };
  const roadLength = (r: number) => along[r][along[r].length - 1];

  const splits = new Map<number, Split[]>();
  const links: { a: number; b: number; cost: number; crossing?: number }[] = [];
  const crossings: RoadCrossing[] = [];
  /** Node for the point `t` along segment k: an existing end point, or a new node splitting the segment. */
  const nodeOnSegment = (k: number, t: number) => {
    if (t <= 1e-6) return segNode(k, 0);
    if (t >= 1 - 1e-6) return segNode(k, 1);
    const node = addNode(lerp(segA(k), segB(k), t));
    const list = splits.get(k);
    if (list) list.push({ t, node });
    else splits.set(k, [{ t, node }]);
    return node;
  };

  /** Distance from p to the nearest point of road `road`, or Infinity when none is within `radius`. */
  const distanceToRoad = (p: ImagePoint, road: number, radius: number) => {
    let best = Infinity;
    for (const k of segmentGrid.query(p.x, p.y, radius)) {
      if (segRoad[k] === road) best = Math.min(best, closestOnSegment(p, segA(k), segB(k)).distance);
    }
    return best;
  };
  /**
   * Share of road seg's points within `sameRoadSpanPx` (along it) of the point `t` on segment seg that lie within
   * `sameRoadPx` of road `other`: near 1 when the two are one road drawn twice.
   */
  const overlap = (seg: number, t: number, other: number) => {
    const r = segRoad[seg];
    const at = alongAt(seg, t);
    let total = 0;
    let close = 0;
    along[r].forEach((d, i) => {
      if (Math.abs(d - at) > options.sameRoadSpanPx) return;
      total++;
      if (distanceToRoad(roads[r][i], other, options.sameRoadPx) <= options.sameRoadPx) close++;
    });
    return total === 0 ? 0 : close / total;
  };

  // ---- crossings
  /** Road ends (as "road:end") that already meet another road at a crossing, so they are not dead ends. */
  const endsAtCrossing = new Set<string>();
  for (let k = 0; k < segRoad.length; k++) {
    const a = segA(k);
    const b = segB(k);
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const reach = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) / 2;
    for (const m of segmentGrid.query(cx, cy, reach)) {
      if (m <= k) continue;
      if (segRoad[m] === segRoad[k] && Math.abs(segIndex[m] - segIndex[k]) <= 1) continue;
      const crossing = segmentCrossing(a, b, segA(m), segB(m));
      if (!crossing) continue;
      const nearEnd = (seg: number, t: number) => {
        const r = segRoad[seg];
        const at = alongAt(seg, t);
        if (at <= options.junctionEndPx) endsAtCrossing.add(`${r}:0`);
        if (roadLength(r) - at <= options.junctionEndPx) endsAtCrossing.add(`${r}:1`);
        return at <= options.junctionEndPx || roadLength(r) - at <= options.junctionEndPx;
      };
      const junction = nearEnd(k, crossing.t) || nearEnd(m, crossing.u);
      const sameRoad =
        segRoad[k] !== segRoad[m] &&
        Math.max(overlap(k, crossing.t, segRoad[m]), overlap(m, crossing.u, segRoad[k])) >= options.sameRoadShare;
      const nodeK = nodeOnSegment(k, crossing.t);
      const nodeM = nodeOnSegment(m, crossing.u);
      if (junction || sameRoad) {
        links.push({ a: nodeK, b: nodeM, cost: 0 });
      } else {
        links.push({ a: nodeK, b: nodeM, cost: options.crossingPenaltyPx, crossing: crossings.length });
        crossings.push({ point: point(nodeK) });
      }
    }
  }

  // ---- gaps at road ends
  /** Closest point on each other road within `radius` of road r's end, one per road (nearest first). */
  const nearbyRoads = (r: number, end: 0 | 1, radius: number) => {
    const p = end === 0 ? roads[r][0] : roads[r][roads[r].length - 1];
    const endAlong = end === 0 ? 0 : roadLength(r);
    const best = new Map<number, { k: number; t: number; distance: number }>();
    for (const k of segmentGrid.query(p.x, p.y, radius)) {
      const other = segRoad[k];
      if (other === r) {
        // The road's own points next to this end are not a gap; a loop coming back to it further along is.
        const nearest = Math.min(Math.abs(alongAt(k, 0) - endAlong), Math.abs(alongAt(k, 1) - endAlong));
        if (nearest <= 3 * radius) continue;
      }
      const hit = closestOnSegment(p, segA(k), segB(k));
      if (hit.distance > radius) continue;
      const current = best.get(other);
      if (!current || hit.distance < current.distance) best.set(other, { k, t: hit.t, distance: hit.distance });
    }
    return [...best.values()].sort((x, y) => x.distance - y.distance);
  };
  const bridge = (r: number, end: 0 | 1, hit: { k: number; t: number; distance: number }) => {
    const endNode = roadBase[r] + (end === 0 ? 0 : roads[r].length - 1);
    links.push({ a: endNode, b: nodeOnSegment(hit.k, hit.t), cost: hit.distance * options.gapCostFactor });
  };

  const deadEnds: [number, 0 | 1][] = [];
  roads.forEach((road, r) => {
    if (road.length < 2) return;
    for (const end of [0, 1] as const) {
      const hits = nearbyRoads(r, end, options.gapPx);
      for (const hit of hits) bridge(r, end, hit);
      if (hits.length === 0 && !endsAtCrossing.has(`${r}:${end}`)) deadEnds.push([r, end]);
    }
  });
  for (const [r, end] of deadEnds) {
    const [nearest] = nearbyRoads(r, end, options.deadEndGapPx);
    if (nearest) bridge(r, end, nearest);
  }

  // ---- drivable pieces: each segment from end to end through its split points
  const edgeA: number[] = [];
  const edgeB: number[] = [];
  for (let k = 0; k < segRoad.length; k++) {
    const chain = [segNode(k, 0), ...(splits.get(k) ?? []).sort((x, y) => x.t - y.t).map((s) => s.node), segNode(k, 1)];
    for (let i = 0; i + 1 < chain.length; i++) {
      edgeA.push(chain[i]);
      edgeB.push(chain[i + 1]);
    }
  }

  // ---- adjacency (undirected)
  const nodeCount = xs.length;
  const degree = new Int32Array(nodeCount + 1);
  const all: { a: number; b: number; cost: number; crossing?: number }[] = [];
  for (let e = 0; e < edgeA.length; e++) {
    all.push({ a: edgeA[e], b: edgeB[e], cost: distance(point(edgeA[e]), point(edgeB[e])) });
  }
  all.push(...links);
  for (const { a, b } of all) {
    degree[a]++;
    degree[b]++;
  }
  const offsets = new Int32Array(nodeCount + 1);
  for (let n = 0; n < nodeCount; n++) offsets[n + 1] = offsets[n] + degree[n];
  const fill = offsets.slice(0, nodeCount);
  const targets = new Int32Array(offsets[nodeCount]);
  const costs = new Float64Array(offsets[nodeCount]);
  const linkCrossing = new Int32Array(offsets[nodeCount]).fill(-1);
  for (const { a, b, cost, crossing = -1 } of all) {
    linkCrossing[fill[a]] = crossing;
    targets[fill[a]] = b;
    costs[fill[a]++] = cost;
    linkCrossing[fill[b]] = crossing;
    targets[fill[b]] = a;
    costs[fill[b]++] = cost;
  }

  const edgeGrid = new SpatialGrid(GRID_CELL_PX);
  for (let e = 0; e < edgeA.length; e++) {
    const a = point(edgeA[e]);
    const b = point(edgeB[e]);
    edgeGrid.insert(e, Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y));
  }

  return {
    nodeCount,
    xs: Float64Array.from(xs),
    ys: Float64Array.from(ys),
    offsets,
    targets,
    costs,
    linkCrossing,
    crossings,
    edgeA: Int32Array.from(edgeA),
    edgeB: Int32Array.from(edgeB),
    edgeGrid,
  };
}

export const nodePoint = (graph: RoadGraph, n: number): ImagePoint => ({ x: graph.xs[n], y: graph.ys[n] });

/** Nearest point on a drivable road to `p`, searching up to `maxDistance` pixels away, or null when none is that close. */
export function snapToRoad(graph: RoadGraph, p: ImagePoint, maxDistance = Infinity): RoadSnap | null {
  // Grow the search until something is found: most points are near a road, so the first ring usually answers.
  for (let radius = GRID_CELL_PX; ; radius *= 4) {
    const r = Math.min(radius, maxDistance);
    let best: RoadSnap | null = null;
    for (const e of graph.edgeGrid.query(p.x, p.y, r)) {
      const hit = closestOnSegment(p, nodePoint(graph, graph.edgeA[e]), nodePoint(graph, graph.edgeB[e]));
      if (hit.distance <= r && (!best || hit.distance < best.distance)) best = { edge: e, ...hit };
    }
    if (best) return best;
    if (r >= maxDistance || radius > 1 << 16) return null;
  }
}
