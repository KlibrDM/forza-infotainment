import { describe, expect, it } from "vitest";

import { DEFAULT_SCREEN_LAYOUT, isScreenId, restoreScreenLayout } from "@/features/screens/lib/screenLayout";

describe("isScreenId", () => {
  it("accepts registered screen ids only", () => {
    expect(isScreenId("media")).toBe(true);
    expect(isScreenId("settings")).toBe(true);
    expect(isScreenId("radio")).toBe(false);
    expect(isScreenId(3)).toBe(false);
    expect(isScreenId(null)).toBe(false);
  });
});

describe("restoreScreenLayout", () => {
  it("restores a valid layout", () => {
    expect(restoreScreenLayout({ activeScreen: "stats", splitView: true })).toEqual({
      activeScreen: "stats",
      splitView: true,
    });
  });

  it("keeps a closed screen", () => {
    expect(restoreScreenLayout({ activeScreen: null, splitView: true })).toEqual({ activeScreen: null, splitView: true });
  });

  it("drops unknown screens but keeps the split preference", () => {
    expect(restoreScreenLayout({ activeScreen: "garage", splitView: true })).toEqual({
      activeScreen: null,
      splitView: true,
    });
  });

  it("falls back to defaults for missing or malformed data", () => {
    expect(restoreScreenLayout(undefined)).toEqual(DEFAULT_SCREEN_LAYOUT);
    expect(restoreScreenLayout("media")).toEqual(DEFAULT_SCREEN_LAYOUT);
    expect(restoreScreenLayout({ activeScreen: "media", splitView: "yes" })).toEqual({
      activeScreen: "media",
      splitView: false,
    });
  });
});
