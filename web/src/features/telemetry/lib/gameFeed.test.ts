import { describe, expect, it } from "vitest";

import { resolveGameFeed } from "@/features/telemetry/lib/gameFeed";

describe("resolveGameFeed", () => {
  it("is live only when packets flow and a session is running", () => {
    expect(resolveGameFeed("live", true)).toBe("live");
  });

  it("reports a pause when packets flow without an active session", () => {
    expect(resolveGameFeed("live", false)).toBe("paused");
    expect(resolveGameFeed("live", undefined)).toBe("paused");
  });

  it("passes link problems through, whatever the last packet said", () => {
    expect(resolveGameFeed("waiting", true)).toBe("waiting");
    expect(resolveGameFeed("offline", true)).toBe("offline");
    expect(resolveGameFeed("no-listener", false)).toBe("no-listener");
  });
});
