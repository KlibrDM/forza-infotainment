import { describe, expect, it, vi } from "vitest";

import { onTelemetryPacket, publishTelemetryPacket } from "@/lib/telemetry/packetListeners";
import type { TelemetryPacket } from "@/types/telemetry";

describe("packet listeners", () => {
  it("delivers every packet until unsubscribed, and isolates failing listeners", () => {
    const packet = { carOrdinal: 1 } as TelemetryPacket;
    const good = vi.fn();
    const bad = vi.fn(() => {
      throw new Error("boom");
    });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const offBad = onTelemetryPacket(bad);
    const offGood = onTelemetryPacket(good);
    publishTelemetryPacket(packet);
    publishTelemetryPacket(packet);
    expect(good).toHaveBeenCalledTimes(2);
    expect(error).toHaveBeenCalledTimes(2);
    offGood();
    offBad();
    publishTelemetryPacket(packet);
    expect(good).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });
});
