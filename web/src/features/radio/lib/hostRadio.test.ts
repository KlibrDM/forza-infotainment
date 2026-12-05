import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  HOST_RADIO_MIN_INTERVAL_MS,
  HostRadioSender,
  hostRadioCommand,
  reactToHostRadio,
  type HostRadioCommand,
} from "@/features/radio/lib/hostRadio";
import type { RadioStation } from "@/types/radio";

const station: RadioStation = {
  id: "a",
  name: "Station A",
  genre: "Pop",
  kind: "stream",
  url: "https://a.example/live",
  colors: ["#000", "#fff"],
};
const play = (volume = 0.5, url: string | null = station.url): HostRadioCommand => ({
  type: "radio",
  url,
  volume,
  muted: false,
});

describe("hostRadioCommand", () => {
  it("asks for the station's stream only while playing", () => {
    expect(hostRadioCommand(station, true, 0.4, true)).toEqual({ type: "radio", url: station.url, volume: 0.4, muted: true });
    expect(hostRadioCommand(station, false, 0.4, false).url).toBeNull();
    expect(hostRadioCommand(null, true, 0.4, false).url).toBeNull();
    expect(hostRadioCommand({ ...station, kind: "embed" }, true, 0.4, false).url).toBeNull();
  });
});

describe("HostRadioSender", () => {
  let sent: HostRadioCommand[];
  let connected: boolean;
  let sender: HostRadioSender;

  beforeEach(() => {
    vi.useFakeTimers();
    sent = [];
    connected = true;
    sender = new HostRadioSender((command) => connected && sent.push(command) > 0);
  });
  afterEach(() => vi.useRealTimers());

  it("never stops the host before this connection asked it to play", () => {
    sender.update(play(0.5, null));
    expect(sent).toEqual([]);
    sender.update(play());
    sender.update(play(0.5, null));
    expect(sent.map((c) => c.url)).toEqual([station.url, null]);
    expect(sender.askedToPlay).toBe(false);
  });

  it("sends each change once, play and stop at once, volume throttled with a trailing send", () => {
    sender.update(play(0.5));
    sender.update(play(0.5)); // unchanged
    sender.update(play(0.6));
    sender.update(play(0.7));
    expect(sent.map((c) => c.volume)).toEqual([0.5]);
    vi.advanceTimersByTime(HOST_RADIO_MIN_INTERVAL_MS);
    expect(sent.map((c) => c.volume)).toEqual([0.5, 0.7]);

    sender.update(play(0.8));
    sender.update(play(0.8, null)); // a stop is never delayed and drops the pending volume
    vi.advanceTimersByTime(HOST_RADIO_MIN_INTERVAL_MS);
    expect(sent.map((c) => [c.url, c.volume])).toEqual([
      [station.url, 0.5],
      [station.url, 0.7],
      [null, 0.8],
    ]);
  });

  it("starts from scratch after a reset, and retries what could not be sent", () => {
    connected = false;
    sender.update(play());
    expect(sender.askedToPlay).toBe(false);
    connected = true;
    sender.update(play());
    expect(sent).toHaveLength(1);
    sender.reset();
    sender.update(play(0.5, null)); // fresh connection: no stop first
    sender.update(play());
    expect(sent).toHaveLength(2);
  });
});

describe("reactToHostRadio", () => {
  const local = { stationUrl: station.url, isPlaying: true, firstReport: false };

  it("follows the host's progress on this screen's station", () => {
    expect(reactToHostRadio({ status: "loading", url: station.url }, local)).toBe("loading");
    expect(reactToHostRadio({ status: "playing", url: station.url }, local)).toBe("playing");
    expect(reactToHostRadio({ status: "error", url: station.url }, local)).toBe("error");
    expect(reactToHostRadio({ status: "idle", url: null }, local)).toBeNull();
    expect(reactToHostRadio({ status: "playing", url: "https://other.example" }, local)).toBeNull();
  });

  it("adopts what the host plays only on the first report after connecting", () => {
    const paused = { ...local, isPlaying: false };
    expect(reactToHostRadio({ status: "playing", url: station.url }, { ...paused, firstReport: true })).toBe("adopt");
    expect(reactToHostRadio({ status: "playing", url: station.url }, paused)).toBeNull();
    expect(reactToHostRadio({ status: "error", url: station.url }, { ...paused, firstReport: true })).toBeNull();
    expect(reactToHostRadio({ status: "playing", url: station.url }, { ...paused, stationUrl: null })).toBeNull();
  });
});
