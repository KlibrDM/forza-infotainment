/**
 * Shapes of the messages pushed by the Python app over the WebSocket.
 * Field names mirror `forza_infotainment/telemetry/packet.py`.
 */
import type { RadioStatus } from "@/types/radio";

export const WHEELS = ["FrontLeft", "FrontRight", "RearLeft", "RearRight"] as const;
export type Wheel = (typeof WHEELS)[number];

type PerWheel<Prefix extends string, T = number> = { [K in Wheel as `${Prefix}${K}`]: T };

export type PacketFormat = "sled" | "fm7_dash" | "fh_dash" | "fm2023_dash";

/** Sled block - present in every packet format. */
export type SledData = {
  isRaceOn: boolean;
  timestampMs: number;
  engineMaxRpm: number;
  engineIdleRpm: number;
  currentEngineRpm: number;
  accelerationX: number;
  accelerationY: number;
  accelerationZ: number;
  velocityX: number;
  velocityY: number;
  velocityZ: number;
  angularVelocityX: number;
  angularVelocityY: number;
  angularVelocityZ: number;
  /** Radians. */
  yaw: number;
  pitch: number;
  roll: number;
  carOrdinal: number;
  carClass: number;
  carPerformanceIndex: number;
  drivetrainType: number;
  numCylinders: number;
} & PerWheel<"normalizedSuspensionTravel"> &
  PerWheel<"tireSlipRatio"> &
  PerWheel<"wheelRotationSpeed"> &
  PerWheel<"wheelOnRumbleStrip"> &
  PerWheel<"wheelInPuddleDepth"> &
  PerWheel<"surfaceRumble"> &
  PerWheel<"tireSlipAngle"> &
  PerWheel<"tireCombinedSlip"> &
  PerWheel<"suspensionTravelMeters">;

/** Dash block - present in Horizon / Motorsport "Dash" formats. */
export type DashData = {
  /** World position in metres. X/Z is the ground plane, Y is height. */
  positionX: number;
  positionY: number;
  positionZ: number;
  /** m/s */
  speed: number;
  /** Watts */
  power: number;
  /** Newton-metres */
  torque: number;
  boost: number;
  /** 0..1 */
  fuel: number;
  distanceTraveled: number;
  /** Seconds */
  bestLap: number;
  lastLap: number;
  currentLap: number;
  currentRaceTime: number;
  lapNumber: number;
  racePosition: number;
  /** 0..255 */
  accel: number;
  brake: number;
  clutch: number;
  handBrake: number;
  gear: number;
  /** -127..127 */
  steer: number;
  normalizedDrivingLine: number;
  normalizedAIBrakeDifference: number;
} & PerWheel<"tireTemp">;

export type DerivedData = {
  carClass: string;
  drivetrain: string;
  rpmRatio: number;
  speedKmh: number;
  speedMph: number;
  powerKw?: number;
  powerHp?: number;
  torqueNm?: number;
  boostPsi?: number;
  /** "R", "N" or "1".."10" */
  gear?: string;
  throttle?: number;
  brake?: number;
  clutch?: number;
  handBrake?: number;
  steer?: number;
  tireTempC?: Record<Wheel, number>;
};

export type TelemetryPacket = SledData &
  Partial<DashData> & {
    format: PacketFormat;
    packetSize: number;
    derived: DerivedData;
  };

export type ServerStatus = {
  version: string;
  time: number;
  udp: {
    running: boolean;
    port: number;
    receiving: boolean;
    packetsPerSecond: number;
    format: string;
  };
  server: {
    port: number;
    wsPath: string;
    clients: number;
    lanUrls: string[];
  };
  /** Absent on hosts older than the key relay. */
  input?: {
    /** True when the host can simulate key presses (Windows only). */
    keyRelay: boolean;
  };
  /** Absent on hosts older than radio playback on the host. */
  audio?: {
    /** True when the host can play the radio itself (the desktop app; not `--headless`). */
    hostRadio: boolean;
  };
};

/** What the host's radio player is doing (`forza_infotainment/host_radio.py`). */
export type HostRadioState = { status: RadioStatus; url: string | null };

export type ServerMessage =
  | { type: "hello"; version: string; status: ServerStatus }
  | { type: "telemetry"; seq: number; data: TelemetryPacket }
  | { type: "status"; status: ServerStatus }
  /** Sent right after `hello` and whenever the host radio player changes. */
  | ({ type: "radio" } & HostRadioState)
  | { type: "pong" };

/** Messages the web app sends to the Python app. */
export type ClientMessage =
  | { type: "ping" }
  /** Relayed by the host as a simulated key press: a single letter or digit. */
  | { type: "keyPress"; key: string }
  /**
   * Settings → Features → Play radio on the host PC: what the host should play. `url: null` stops it.
   * `volume` is 0..1 (linear, like `HTMLMediaElement.volume`).
   */
  | { type: "radio"; url: string | null; volume: number; muted: boolean };

export type ConnectionState = "connecting" | "open" | "closed";
