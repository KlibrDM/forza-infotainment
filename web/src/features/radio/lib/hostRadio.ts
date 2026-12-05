import type { RadioStation } from "@/types/radio";
import type { ClientMessage, HostRadioState } from "@/types/telemetry";

export type HostRadioCommand = Extract<ClientMessage, { type: "radio" }>;

/** Volume drags send many updates: at most one per this interval reaches the host (play/stop are never delayed). */
export const HOST_RADIO_MIN_INTERVAL_MS = 150;

/** What the host should play for this radio state. The host can only play direct streams. */
export function hostRadioCommand(
  station: RadioStation | null,
  isPlaying: boolean,
  volume: number,
  muted: boolean,
): HostRadioCommand {
  const url = isPlaying && station?.kind === "stream" ? station.url : null;
  return { type: "radio", url, volume, muted };
}

const sameCommand = (a: HostRadioCommand | null, b: HostRadioCommand) =>
  a !== null && a.url === b.url && a.volume === b.volume && a.muted === b.muted;

/**
 * Sends the wanted radio state to the host, once per change. Station and play/pause changes go at once; volume-only
 * changes are throttled (trailing send, so the last value always arrives).
 *
 * On a fresh connection (`reset`) a stop is never sent before a play: a screen that was just opened or reloaded is
 * paused, and must not silence what the host is already playing for another screen (or for this one before the
 * reload). Framework-agnostic so it can be unit tested.
 */
export class HostRadioSender {
  private readonly send: (command: HostRadioCommand) => boolean;
  private readonly minIntervalMs: number;
  private last: HostRadioCommand | null = null;
  private lastAt = Number.NEGATIVE_INFINITY;
  private pending: HostRadioCommand | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(send: (command: HostRadioCommand) => boolean, minIntervalMs = HOST_RADIO_MIN_INTERVAL_MS) {
    this.send = send;
    this.minIntervalMs = minIntervalMs;
  }

  /** True when the last command this sender delivered asked the host to play. */
  get askedToPlay(): boolean {
    return this.last?.url != null;
  }

  update(command: HostRadioCommand): void {
    if (this.last === null && command.url === null) return;
    this.cancelPending();
    if (sameCommand(this.last, command)) return;
    const wait = this.lastAt + this.minIntervalMs - Date.now();
    if (command.url !== this.last?.url || wait <= 0) {
      this.deliver(command);
      return;
    }
    this.pending = command;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      const pending = this.pending;
      this.pending = null;
      if (pending) this.deliver(pending);
    }, wait);
  }

  /** Forget what was sent: call when the connection drops, since the next one starts from scratch. */
  reset(): void {
    this.cancelPending();
    this.last = null;
    this.lastAt = Number.NEGATIVE_INFINITY;
  }

  private deliver(command: HostRadioCommand): void {
    if (this.send(command)) {
      this.last = command;
      this.lastAt = Date.now();
    }
  }

  private cancelPending(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.pending = null;
  }
}

/**
 * How this screen follows a report from the host player:
 * - `adopt`: the first report after connecting says the host is playing this screen's station, but this screen is
 *   paused (a reload, or the radio was started from another screen): show it as playing.
 * - `loading` / `playing` / `error`: the host's progress on the station this screen asked for.
 * - `null`: ignore (another station, or the host is idle: a pause here or on another screen).
 */
export function reactToHostRadio(
  report: HostRadioState,
  local: { stationUrl: string | null; isPlaying: boolean; firstReport: boolean },
): "adopt" | "loading" | "playing" | "error" | null {
  if (local.stationUrl === null || report.url !== local.stationUrl) return null;
  if (!local.isPlaying) {
    return local.firstReport && (report.status === "playing" || report.status === "loading") ? "adopt" : null;
  }
  return report.status === "idle" ? null : report.status;
}
