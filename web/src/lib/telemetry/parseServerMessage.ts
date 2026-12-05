import type { RadioStatus } from "@/types/radio";
import type { ServerMessage } from "@/types/telemetry";

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isStatus = (value: unknown): boolean =>
  isObject(value) && isObject(value.udp) && isObject(value.server);

const RADIO_STATUSES: readonly unknown[] = ["idle", "loading", "playing", "error"];

const isPacket = (value: unknown): boolean =>
  isObject(value) && typeof value.format === "string" && isObject(value.derived);

/**
 * Parse one WebSocket text frame into a `ServerMessage`, or return `null` if it
 * is malformed. Checks the envelope and the objects consumers dereference
 * (`status.udp/server`, `data.derived`); it does not validate every packet field.
 */
export function parseServerMessage(raw: string): ServerMessage | null {
  let message: unknown;
  try {
    message = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(message)) return null;

  switch (message.type) {
    case "hello":
      return typeof message.version === "string" && isStatus(message.status)
        ? (message as ServerMessage)
        : null;
    case "status":
      return isStatus(message.status) ? (message as ServerMessage) : null;
    case "telemetry":
      return Number.isFinite(message.seq) && isPacket(message.data) ? (message as ServerMessage) : null;
    case "radio":
      return RADIO_STATUSES.includes(message.status) && (message.url === null || typeof message.url === "string")
        ? { type: "radio", status: message.status as RadioStatus, url: message.url }
        : null;
    case "pong":
      return { type: "pong" };
    default:
      return null;
  }
}
