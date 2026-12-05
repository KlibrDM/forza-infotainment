import { describe, expect, it } from "vitest";

import { mayReachHost } from "@/lib/telemetry/hostMessageGate";

const off = { gameControls: false, radioOnHost: false };

describe("mayReachHost", () => {
  it("lets key presses through only while game controls are on", () => {
    expect(mayReachHost({ type: "keyPress", key: "g" }, { ...off, gameControls: true })).toBe(true);
    expect(mayReachHost({ type: "keyPress", key: "g" }, { ...off, radioOnHost: true })).toBe(false);
  });

  it("lets the host play the radio only while radio on the host is on, but always lets it stop", () => {
    const play = { type: "radio", url: "https://a.example/s", volume: 1, muted: false } as const;
    expect(mayReachHost(play, { ...off, radioOnHost: true })).toBe(true);
    expect(mayReachHost(play, { ...off, gameControls: true })).toBe(false);
    expect(mayReachHost({ ...play, url: null }, off)).toBe(true);
  });

  it("always lets other messages through", () => {
    expect(mayReachHost({ type: "ping" }, off)).toBe(true);
  });
});
