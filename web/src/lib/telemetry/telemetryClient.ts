import { parseServerMessage } from "@/lib/telemetry/parseServerMessage";
import type { ClientMessage, ServerMessage } from "@/types/telemetry";

type Handlers = {
  onMessage: (message: ServerMessage) => void;
  onStateChange: (state: "connecting" | "open" | "closed") => void;
};

const MIN_BACKOFF_MS = 500;
const MAX_BACKOFF_MS = 10_000;
const PING_INTERVAL_MS = 15_000;

/**
 * Resilient WebSocket client: reconnects with exponential backoff + jitter,
 * sends keep-alive pings, and ignores malformed frames.
 * Framework-agnostic so it can be unit tested or reused outside React.
 */
export class TelemetryClient {
  private socket: WebSocket | null = null;
  private retry = 0;
  private reconnectTimer: number | undefined;
  private pingTimer: number | undefined;
  private stopped = true;
  private readonly url: string;
  private readonly handlers: Handlers;

  constructor(url: string, handlers: Handlers) {
    this.url = url;
    this.handlers = handlers;
  }

  start(): void {
    this.stopped = false;
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    window.clearTimeout(this.reconnectTimer);
    window.clearInterval(this.pingTimer);
    if (this.socket) {
      this.socket.onclose = null;
      this.socket.close(1000, "client stopped");
      this.socket = null;
    }
    this.handlers.onStateChange("closed");
  }

  private connect(): void {
    if (this.stopped) return;
    this.handlers.onStateChange("connecting");

    let socket: WebSocket;
    try {
      socket = new WebSocket(this.url);
    } catch {
      this.scheduleReconnect(); // invalid URL etc.
      return;
    }
    this.socket = socket;

    socket.onopen = () => {
      this.retry = 0;
      this.handlers.onStateChange("open");
      window.clearInterval(this.pingTimer);
      this.pingTimer = window.setInterval(() => this.send({ type: "ping" }), PING_INTERVAL_MS);
    };

    socket.onmessage = (event) => {
      if (typeof event.data !== "string") return;
      // Ignore malformed frames - never let one bad packet kill the stream.
      const message = parseServerMessage(event.data);
      if (message) this.handlers.onMessage(message);
    };

    socket.onclose = () => {
      window.clearInterval(this.pingTimer);
      this.socket = null;
      this.handlers.onStateChange("closed");
      this.scheduleReconnect();
    };

    socket.onerror = () => socket.close();
  }

  private scheduleReconnect(): void {
    if (this.stopped) return;
    const base = Math.min(MAX_BACKOFF_MS, MIN_BACKOFF_MS * 2 ** this.retry);
    const delay = base / 2 + Math.random() * (base / 2);
    this.retry += 1;
    window.clearTimeout(this.reconnectTimer);
    this.reconnectTimer = window.setTimeout(() => this.connect(), delay);
  }

  /** Sends a message if the socket is open. Returns false (and drops it) otherwise. */
  send(message: ClientMessage): boolean {
    if (this.socket?.readyState !== WebSocket.OPEN) return false;
    this.socket.send(JSON.stringify(message));
    return true;
  }
}
