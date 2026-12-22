import { describe, expect, it } from "vitest";

import {
  decodeMarkerFile,
  groupByLayer,
  markerDestinationName,
  markerTypes,
  markerWorld,
  type MapMarker,
} from "@/lib/markers/markers";

import { MARKER_ICONS_URL, MARKER_STYLES } from "@/config/markers";

import shipped from "../../../public/maps/markers.json?raw";

const marker = (over: Partial<MapMarker>): MapMarker => ({
  id: "m",
  name: "",
  category: "",
  markerType: "road_race",
  markerLabel: "Road Race",
  layer: "Road Races",
  notes: "",
  mapX: 0,
  mapY: 0,
  percentX: 0,
  percentY: 0,
  ...over,
});

const file = (markers: unknown[]) => ({
  version: 1,
  source: "test",
  image: { width: 100, height: 200 },
  toWorld: { a: 2, b: 0, c: -100, d: 0, e: -2, f: 200 },
  markers,
});

describe("decodeMarkerFile", () => {
  it("reads a valid file", () => {
    const data = decodeMarkerFile(file([{ id: "a", markerType: "house", markerLabel: "House", mapX: 1, mapY: 2 }]));
    expect(data.image).toEqual({ width: 100, height: 200 });
    expect(data.markers).toHaveLength(1);
    expect(data.markers[0]).toMatchObject({ id: "a", markerType: "house", markerLabel: "House", notes: "", layer: "" });
  });

  it("skips malformed markers instead of failing", () => {
    const data = decodeMarkerFile(
      file([
        { id: "ok", markerType: "house", mapX: 1, mapY: 2 },
        { id: "no-type", mapX: 1, mapY: 2 },
        { id: "no-position", markerType: "house", mapX: "1", mapY: 2 },
        null,
      ]),
    );
    expect(data.markers.map((m) => m.id)).toEqual(["ok"]);
    // A missing label falls back to the type.
    expect(data.markers[0].markerLabel).toBe("house");
  });

  it("rejects files it can't place", () => {
    expect(() => decodeMarkerFile({ ...file([]), version: 2 })).toThrow();
    expect(() => decodeMarkerFile({ ...file([]), toWorld: { a: 1 } })).toThrow();
    expect(() => decodeMarkerFile({ ...file([]), image: null })).toThrow();
  });
});

describe("markerWorld", () => {
  it("applies the file's transform", () => {
    const { toWorld } = decodeMarkerFile(file([]));
    expect(markerWorld(toWorld, { mapX: 50, mapY: 100 })).toEqual({ x: 0, z: 0 });
    expect(markerWorld(toWorld, { mapX: 100, mapY: 0 })).toEqual({ x: 100, z: 200 });
  });
});

describe("markerTypes", () => {
  it("counts each type and sorts by layer, then label", () => {
    const types = markerTypes([
      marker({ markerType: "street_race", markerLabel: "Street Race" }),
      marker({ markerType: "road_race" }),
      marker({ markerType: "road_race" }),
      marker({ markerType: "house", markerLabel: "House", layer: "Houses" }),
    ]);
    expect(types).toEqual([
      { type: "house", label: "House", layer: "Houses", count: 1 },
      { type: "road_race", label: "Road Race", layer: "Road Races", count: 2 },
      { type: "street_race", label: "Street Race", layer: "Road Races", count: 1 },
    ]);
    expect(groupByLayer(types).map((g) => [g.layer, g.types.length])).toEqual([
      ["Houses", 1],
      ["Road Races", 2],
    ]);
  });

  it("puts layers in the given order (ignoring case), and unlisted ones after it, alphabetically", () => {
    const types = markerTypes(
      [
        marker({ markerType: "house", markerLabel: "House", layer: "Houses" }),
        marker({ markerType: "zebra", markerLabel: "Zebra", layer: "Zoo" }),
        marker({ markerType: "road_race" }),
        marker({ markerType: "ant", markerLabel: "Ant", layer: "Animals" }),
        marker({ markerType: "barn_find", markerLabel: "Barn Find", layer: "Barn Finds" }),
      ],
      ["road races", "Barn Finds", "Houses"],
    );
    expect(groupByLayer(types).map((g) => g.layer)).toEqual(["Road Races", "Barn Finds", "Houses", "Animals", "Zoo"]);
  });
});

describe("shipped markers.json", () => {
  const data = decodeMarkerFile(JSON.parse(shipped));

  it("decodes every marker, with unique ids", () => {
    expect(data.markers.length).toBeGreaterThan(500);
    expect(data.markers.length).toBe((JSON.parse(shipped) as { markers: unknown[] }).markers.length);
    expect(new Set(data.markers.map((m) => m.id)).size).toBe(data.markers.length);
  });

  it("gives every type in the file its own style and colour", () => {
    const types = markerTypes(data.markers).map((t) => t.type);
    expect(types.filter((t) => !Object.hasOwn(MARKER_STYLES, t))).toEqual([]);
    const colors = Object.values(MARKER_STYLES).map((s) => s.color.toLowerCase());
    expect(new Set(colors).size).toBe(colors.length);
  });

  it("has a file for every type's image", () => {
    const files = new Set(
      Object.keys(import.meta.glob("../../../public/maps/marker-icons/*.png")).map(
        (path) => `${MARKER_ICONS_URL}/${path.split("/").pop()}`,
      ),
    );
    const images = Object.values(MARKER_STYLES).flatMap((s) => (s.image ? [s.image] : []));
    expect(images.length).toBeGreaterThan(0);
    expect(images.filter((image) => !files.has(image))).toEqual([]);
  });

  it("places markers inside the game world (about ±10 km)", () => {
    for (const m of data.markers) {
      const world = markerWorld(data.toWorld, m);
      expect(Math.abs(world.x)).toBeLessThan(12_000);
      expect(Math.abs(world.z)).toBeLessThan(12_000);
    }
  });
});

describe("markerDestinationName", () => {
  const named = (name: string, notes: string, markerLabel = "Barn Find", layer = "Barn Finds") =>
    markerDestinationName({ name, notes, markerLabel, layer });

  it("uses the notes when the name is only the type", () => {
    expect(named("Barn Find", "1971 Nissan Skyline 2000GT-R")).toBe("1971 Nissan Skyline 2000GT-R");
    expect(named("Seasonal Job", "Tokyo City Food Delivery", "Seasonal Job", "Seasonal")).toBe("Tokyo City Food Delivery");
  });

  it("keeps a specific name and cuts details after a dash", () => {
    expect(named("Fuji Unkai House", "Fuji Unkai House (830,000 CR) - 10% More Credits", "House", "Houses")).toBe(
      "Fuji Unkai House",
    );
    expect(named("Landmark", "Legend Island Festival Site - big view", "Landmark", "Landmarks")).toBe(
      "Legend Island Festival Site",
    );
  });

  it("ignores placeholder notes and falls back to the label", () => {
    expect(named("Aftermarket Car", "Aftermarket Car marker 174277", "Aftermarket Car", "Aftermarket Cars")).toBe(
      "Aftermarket Car",
    );
    expect(named("", "")).toBe("Barn Find");
  });
});
