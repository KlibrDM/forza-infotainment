import { create } from "zustand";

import type { WorldPoint } from "@/lib/map/calibration";
import type {
  ClientMessage,
  ConnectionState,
  HostRadioState,
  ServerStatus,
  TelemetryPacket,
} from "@/types/telemetry";

/** Packets older than this are considered stale (game paused / closed). */
export const STALE_AFTER_MS = 2_000;
const TRAIL_MAX_POINTS = 1_500;
const TRAIL_MIN_STEP_M = 3;

/** A car as the records know it: ordinal plus rating (PI). */
export type DrivenCar = { ordinal: number; rating: number };

type TelemetryState = {
  connection: ConnectionState;
  packet: TelemetryPacket | null;
  status: ServerStatus | null;
  seq: number;
  lastPacketAt: number | null;
  /** Recent driven path in world coordinates (for the map breadcrumb). */
  trail: WorldPoint[];
  /**
   * The last car seen driving (game not paused, a car loaded). Kept while paused or disconnected, since paused
   * packets are zeroed. Replaced only when the car or its rating changes, so subscribers re-render only then.
   */
  lastCar: DrivenCar | null;
  /**
   * The host's radio player, as last reported (a new object per message, so `subscribe` sees every report).
   * Cleared when the connection drops; read by `RadioEngine` when the radio plays on the host.
   */
  hostRadio: HostRadioState | null;

  /**
   * Sends a message to the host over the WebSocket owned by `TelemetryConnection`.
   * Returns false when there is no open connection (the message is dropped, never queued).
   */
  sendToHost: (message: ClientMessage) => boolean;

  setSender: (send: ((message: ClientMessage) => boolean) | null) => void;
  setConnection: (state: ConnectionState) => void;
  setStatus: (status: ServerStatus) => void;
  setHostRadio: (state: HostRadioState) => void;
  ingestPacket: (packet: TelemetryPacket, seq: number) => void;
  clearTrail: () => void;
};

/**
 * Live telemetry. Updated at most once per animation frame by
 * `TelemetryConnection`, so subscribe with narrow selectors.
 */
export const useTelemetryStore = create<TelemetryState>()((set, get) => ({
  connection: "connecting",
  packet: null,
  status: null,
  seq: 0,
  lastPacketAt: null,
  trail: [],
  lastCar: null,
  hostRadio: null,

  sendToHost: () => false,
  setSender: (send) => set({ sendToHost: send ?? (() => false) }),
  setConnection: (connection) => set(connection === "open" ? { connection } : { connection, hostRadio: null }),
  setStatus: (status) => set({ status }),
  setHostRadio: (hostRadio) => set({ hostRadio }),

  ingestPacket: (packet, seq) => {
    const update: Partial<TelemetryState> = { packet, seq, lastPacketAt: Date.now() };

    if (packet.isRaceOn && packet.carOrdinal > 0) {
      const last = get().lastCar;
      if (last?.ordinal !== packet.carOrdinal || last.rating !== packet.carPerformanceIndex) {
        update.lastCar = { ordinal: packet.carOrdinal, rating: packet.carPerformanceIndex };
      }
    }

    if (packet.positionX !== undefined && packet.positionZ !== undefined && packet.isRaceOn) {
      const trail = get().trail;
      const last = trail[trail.length - 1];
      const point = { x: packet.positionX, z: packet.positionZ };
      if (!last || Math.hypot(point.x - last.x, point.z - last.z) >= TRAIL_MIN_STEP_M) {
        // Large jumps mean a teleport / fast travel - start a fresh trail.
        const jumped = last && Math.hypot(point.x - last.x, point.z - last.z) > 500;
        const base = jumped ? [] : trail;
        update.trail = base.length >= TRAIL_MAX_POINTS ? [...base.slice(1), point] : [...base, point];
      }
    }
    set(update);
  },

  clearTrail: () => set({ trail: [] }),
}));

// ----------------------------------------------------------------- selectors
export const selectPacket = (s: TelemetryState) => s.packet;
export const selectConnection = (s: TelemetryState) => s.connection;
export const selectHasPacket = (s: TelemetryState) => s.packet !== null;
