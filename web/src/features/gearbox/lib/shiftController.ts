import {
  DynamicLatch,
  rpmShiftDirection,
  usesSportPoints,
  type DriveMode,
  type ShiftDirection,
} from "@/features/gearbox/lib/shiftRules";
import { TopGearTracker } from "@/features/gearbox/lib/topGear";
import { WheelRadiusEstimator, hasTraction, type WheelSample } from "@/features/gearbox/lib/traction";
import { WHEELS, type TelemetryPacket } from "@/types/telemetry";

/** Minimum time between two shift requests. */
export const MIN_SHIFT_INTERVAL_MS = 300;
/**
 * After a shift request, wait for telemetry to show the new gear before asking again, so a slow
 * shift isn't requested twice. Gives up after this long (the key press was missed or the car is
 * already in top gear) and may ask again; repeated failed upshifts stop for good (see `topGear.ts`).
 */
export const SHIFT_CONFIRM_TIMEOUT_MS = 1000;
/** Below this speed (m/s) the car counts as stopped and gears are left alone. */
export const MIN_MOVING_SPEED_MS = 0.5;
/** Forza reports forward gears as 1..10 (0 = reverse, 11+ = neutral). */
export const MAX_FORWARD_GEAR = 10;

export type ShiftSample = WheelSample & {
  isRaceOn: boolean;
  /** Raw Forza gear: 0 = reverse, 1..10 forward, 11+ = neutral. */
  gear: number;
  rpm: number;
  maxRpm: number;
  /** 0..1 */
  throttle: number;
};

/** The inputs the gearbox needs, or null for packets without the dash block (no gear/throttle). */
export function sampleFromPacket(packet: TelemetryPacket): ShiftSample | null {
  if (packet.gear === undefined || packet.speed === undefined || packet.accel === undefined) return null;
  return {
    isRaceOn: packet.isRaceOn,
    carOrdinal: packet.carOrdinal,
    gear: packet.gear,
    rpm: packet.currentEngineRpm,
    maxRpm: packet.engineMaxRpm,
    throttle: packet.accel / 255,
    speed: packet.speed,
    yawRate: packet.angularVelocityY,
    wheelSpeeds: WHEELS.map((w) => packet[`wheelRotationSpeed${w}`]),
    slipRatios: WHEELS.map((w) => packet[`tireSlipRatio${w}`]),
  };
}

/**
 * Shift the rules ask for in this sample, after the hard guards:
 * not in reverse/neutral, car moving, no downshift from 1st, no upshift from top gear, and no
 * upshift without traction. `radii` are the learned wheel radii (see `traction.ts`);
 * `dynamicSporty` is the Dynamic mode's current state (see `DynamicLatch`).
 */
export function decideShift(
  sample: ShiftSample,
  mode: DriveMode,
  radii: readonly number[] | null,
  dynamicSporty = false,
): ShiftDirection | null {
  const { gear, speed } = sample;
  if (!sample.isRaceOn || !(sample.maxRpm > 0)) return null;
  if (!Number.isInteger(gear) || gear < 1 || gear > MAX_FORWARD_GEAR) return null;
  if (!(speed >= MIN_MOVING_SPEED_MS)) return null;

  const direction = rpmShiftDirection(usesSportPoints(mode, dynamicSporty), sample.rpm, sample.maxRpm, gear);
  if (direction === "down" && gear <= 1) return null;
  if (direction === "up" && (gear >= MAX_FORWARD_GEAR || !hasTraction(speed, sample.wheelSpeeds, radii))) return null;
  return direction;
}

/**
 * Stateful part of the auto gearbox: learns wheel radii, tracks the Dynamic mode's relaxed/sporty
 * state, enforces the minimum delay between shifts and waits for each shift to show up in telemetry.
 * Feed it every packet; it is framework-agnostic.
 */
export class ShiftController {
  private readonly wheels = new WheelRadiusEstimator();
  private readonly dynamic = new DynamicLatch();
  private readonly topGear = new TopGearTracker();
  private lastShiftAt = Number.NEGATIVE_INFINITY;
  private pending: { fromGear: number; direction: ShiftDirection; at: number } | null = null;

  /** The learned top gear of the current car (upshifts from it stopped working), or null while unknown. */
  get learnedTopGear(): number | null {
    return this.topGear.topGear;
  }

  /** The shift to request now, or null. Call `markShifted` once the request has been sent. */
  update(sample: ShiftSample, mode: DriveMode, now: number): ShiftDirection | null {
    this.wheels.update(sample);
    this.topGear.observe(sample.carOrdinal, sample.gear);
    // Tracked in every mode, so switching to Dynamic starts from the driver's recent throttle.
    const dynamicSporty = this.dynamic.update(sample.throttle, now);
    if (this.pending) {
      const { fromGear, direction, at } = this.pending;
      if (sample.gear !== fromGear) {
        if (direction === "up") this.topGear.upshiftSucceeded(fromGear);
        this.pending = null;
      } else if (now - at >= SHIFT_CONFIRM_TIMEOUT_MS) {
        // Key press missed, or there is no higher gear. Repeated failures from one gear mark it as the top gear.
        if (direction === "up") this.topGear.upshiftFailed(fromGear);
        this.pending = null;
      }
    }
    if (this.pending || now - this.lastShiftAt < MIN_SHIFT_INTERVAL_MS) return null;
    const direction = decideShift(sample, mode, this.wheels.radii, dynamicSporty);
    if (direction === "up" && !this.topGear.canUpshiftFrom(sample.gear)) return null;
    return direction;
  }

  markShifted(fromGear: number, direction: ShiftDirection, now: number): void {
    this.lastShiftAt = now;
    this.pending = { fromGear, direction, at: now };
  }

  reset(): void {
    this.wheels.reset();
    this.dynamic.reset();
    this.topGear.reset();
    this.lastShiftAt = Number.NEGATIVE_INFINITY;
    this.pending = null;
  }
}
