import { describe, expect, it } from "vitest";

import { mayReachHost } from "@/lib/telemetry/hostMessageGate";

describe("mayReachHost", () => {
  it("lets key presses through only while game controls are on", () => {
    expect(mayReachHost({ type: "keyPress", key: "g" }, true)).toBe(true);
    expect(mayReachHost({ type: "keyPress", key: "g" }, false)).toBe(false);
  });

  it("always lets other messages through", () => {
    expect(mayReachHost({ type: "ping" }, false)).toBe(true);
  });
});
