import { describe, expect, it } from "vitest";

import { DEFAULT_KEYBINDS } from "@/config/keybinds";
import { conflictingActions, normalizeKeybind, sanitizeKeybinds } from "@/lib/keybinds";

describe("normalizeKeybind", () => {
  it("accepts single letters and digits, lower-cased", () => {
    expect(normalizeKeybind("E")).toBe("e");
    expect(normalizeKeybind("7")).toBe("7");
  });

  it("rejects anything the host won't press", () => {
    for (const key of ["", "ee", " ", "Enter", "-", "é", null, 5]) expect(normalizeKeybind(key)).toBeNull();
  });
});

describe("sanitizeKeybinds", () => {
  it("keeps valid binds and falls back to defaults for the rest", () => {
    expect(sanitizeKeybinds({ shiftUp: "W", shiftDown: "Enter" })).toEqual({ ...DEFAULT_KEYBINDS, shiftUp: "w" });
  });

  it("returns the defaults for garbage", () => {
    expect(sanitizeKeybinds(null)).toEqual(DEFAULT_KEYBINDS);
    expect(sanitizeKeybinds("e")).toEqual(DEFAULT_KEYBINDS);
  });
});

describe("conflictingActions", () => {
  it("is empty for the defaults", () => {
    expect(conflictingActions(DEFAULT_KEYBINDS).size).toBe(0);
  });

  it("flags every action that shares a key", () => {
    const conflicts = conflictingActions({ ...DEFAULT_KEYBINDS, shiftDown: "e" });
    expect([...conflicts].sort()).toEqual(["shiftDown", "shiftUp"]);
  });
});
