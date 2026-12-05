import { describe, expect, it } from "vitest";

import { parseServerMessage } from "@/lib/telemetry/parseServerMessage";

const status = { version: "1.0.0", time: 0, udp: { running: true }, server: { port: 8080 } };
const packet = { format: "fh_dash", packetSize: 324, derived: { speedKmh: 0 } };
const parse = (value: unknown) => parseServerMessage(JSON.stringify(value));

describe("parseServerMessage", () => {
  it("accepts well-formed messages", () => {
    expect(parse({ type: "hello", version: "1.0.0", status })?.type).toBe("hello");
    expect(parse({ type: "status", status })?.type).toBe("status");
    expect(parse({ type: "telemetry", seq: 7, data: packet })).toEqual({ type: "telemetry", seq: 7, data: packet });
    expect(parse({ type: "pong" })).toEqual({ type: "pong" });
    expect(parse({ type: "radio", status: "playing", url: "https://a.example/s" })).toEqual({
      type: "radio",
      status: "playing",
      url: "https://a.example/s",
    });
    expect(parse({ type: "radio", status: "idle", url: null })).toEqual({ type: "radio", status: "idle", url: null });
  });

  it.each([
    ["not JSON", "{oops"],
    ["a non-object", JSON.stringify([1, 2])],
    ["null", "null"],
    ["an unknown type", JSON.stringify({ type: "surprise" })],
    ["telemetry without data", JSON.stringify({ type: "telemetry", seq: 1 })],
    ["telemetry without seq", JSON.stringify({ type: "telemetry", data: packet })],
    ["telemetry with a string seq", JSON.stringify({ type: "telemetry", seq: "1", data: packet })],
    ["telemetry without derived", JSON.stringify({ type: "telemetry", seq: 1, data: { format: "fh_dash" } })],
    ["status without a status", JSON.stringify({ type: "status" })],
    ["radio with an unknown status", JSON.stringify({ type: "radio", status: "paused", url: null })],
    ["radio without a url", JSON.stringify({ type: "radio", status: "idle" })],
    ["hello with a partial status", JSON.stringify({ type: "hello", version: "1", status: { udp: {} } })],
  ])("rejects %s", (_label, raw) => {
    expect(parseServerMessage(raw)).toBeNull();
  });
});
