/**
 * Live readings for instrument clusters. Clusters should read the car through these hooks instead of the telemetry
 * store, so every cluster converts units, picks scales and handles "no data" the same way. Each hook selects only
 * what it needs, so a component re-renders only when its own reading changes: give each needle or readout its own
 * small component that calls one hook, and draw scales from the `use…Scale` hooks, which change only with the car.
 */
import { useState } from "react";

import {
  COOLANT_TEMP_C,
  FUEL_RESERVE,
  gearLabel,
  labelStep,
  oilPressureFraction,
  redlineRpm,
  rpmDialMax,
  rpmLabelStep,
  speedDialMax,
} from "@/features/clusters/lib/scales";
import { useDisplayedGear } from "@/features/gearbox/hooks/useDisplayedGear";
import { classColor, classFromPi } from "@/features/vehicle/lib/carClass";
import { speedFromKmh, speedLabel, tempFromC, tempLabel } from "@/lib/format";
import { useGearboxStore } from "@/stores/gearboxStore";
import { useSettingsStore, type SpeedUnit, type TempUnit } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

/**
 * The last defined value: paused and menu packets are zeroed, so readings that describe the car rather than the
 * moment (its maximum rpm, its fuel) keep their last driving value instead of dropping to zero.
 */
function useLastDefined<T>(value: T | undefined): T | undefined {
  const [kept, setKept] = useState(value);
  // Adjusting state while rendering (React's "storing information from previous renders" pattern).
  if (value !== undefined && value !== kept) setKept(value);
  return value ?? kept;
}

export type SpeedScale = {
  unit: SpeedUnit;
  /** "km/h" or "mph". */
  unitLabel: string;
  /** End of the speedometer scale for the car's PI (see `SPEED_DIAL_MAX`). */
  dialMax: number;
  /** Step between labelled ticks. */
  labelStep: number;
};

/** The speedometer scale for the car being driven, in the user's unit. Changes only with the car or the unit. */
export function useSpeedScale(): SpeedScale {
  const rating = useTelemetryStore((s) => s.lastCar?.rating);
  const unit = useSettingsStore((s) => s.speedUnit);
  const dialMax = speedDialMax(rating, unit);
  return { unit, unitLabel: speedLabel(unit), dialMax, labelStep: labelStep(dialMax) };
}

export type SpeedReading = SpeedScale & {
  /** Current speed in `unit`; 0 without data. */
  value: number;
};

/** Road speed in the user's unit, with its scale. Re-renders with every telemetry update. */
export function useSpeed(): SpeedReading {
  const kmh = useTelemetryStore((s) => s.packet?.derived.speedKmh ?? 0);
  const scale = useSpeedScale();
  return { ...scale, value: speedFromKmh(kmh, scale.unit) };
}

export type RpmScale = {
  /** The car's maximum rpm, kept while paused. Undefined until a car has been driven. */
  engineMaxRpm: number | undefined;
  /** End of the rev counter scale (maximum rpm rounded up to 1000). */
  dialMax: number;
  /** Step between labelled ticks, in rpm. */
  labelStep: number;
  /** Where the red zone starts, in rpm. Undefined while the maximum rpm is unknown. */
  redline: number | undefined;
};

/** A rev counter scale fitted to the car. Changes only with the car. */
export function useRpmScale(): RpmScale {
  const liveMax = useTelemetryStore((s) => (s.packet?.isRaceOn && s.packet.engineMaxRpm > 0 ? s.packet.engineMaxRpm : undefined));
  const engineMaxRpm = useLastDefined(liveMax);
  const dialMax = rpmDialMax(engineMaxRpm);
  return { engineMaxRpm, dialMax, labelStep: rpmLabelStep(dialMax), redline: redlineRpm(engineMaxRpm) };
}

export type RpmReading = RpmScale & {
  /** Current engine rpm; 0 without data. */
  rpm: number;
  /** 0..1 share of the maximum rpm. */
  ratio: number;
};

/** Engine speed with its scale. Re-renders with every telemetry update. */
export function useRpm(): RpmReading {
  const rpm = useTelemetryStore((s) => s.packet?.currentEngineRpm ?? 0);
  const scale = useRpmScale();
  const ratio = scale.engineMaxRpm ? Math.min(1, Math.max(0, rpm / scale.engineMaxRpm)) : 0;
  return { ...scale, rpm, ratio };
}

/**
 * Gear as text ("R", "N", "3", or "D3" while the auto gearbox drives); empty without data or in menus. Like the gear
 * rail, it shows neutral only once it has lasted `NEUTRAL_DISPLAY_DELAY_MS`, so a shift reads 1 -> 2, not 1 -> N -> 2.
 */
export function useGear(): string {
  const gear = useDisplayedGear();
  const auto = useGearboxStore((s) => s.autoEnabled);
  const gameControls = useSettingsStore((s) => s.gameControls);
  return gearLabel(gear, auto && gameControls);
}

export type FuelReading = {
  /** 0..1, kept while paused. 1 until a car has been driven. */
  level: number;
  /** Below `FUEL_RESERVE`. */
  reserve: boolean;
};

/** Fuel level. Forza only drains fuel in some modes, so expect a full tank most of the time. */
export function useFuel(): FuelReading {
  const live = useTelemetryStore((s) => (s.packet?.isRaceOn && s.packet.fuel !== undefined ? s.packet.fuel : undefined));
  const level = Math.min(1, Math.max(0, useLastDefined(live) ?? 1));
  return { level, reserve: level < FUEL_RESERVE };
}

export type TemperatureReading = {
  /** In `unit`. */
  value: number;
  celsius: number;
  unit: TempUnit;
  /** "°C" or "°F". */
  unitLabel: string;
  /** False: the game doesn't send this value, so it is a fixed normal reading. */
  fromGame: boolean;
};

/** Coolant temperature. Not in Forza's telemetry: always a normal `COOLANT_TEMP_C`, in the user's unit. */
export function useCoolantTemp(): TemperatureReading {
  const unit = useSettingsStore((s) => s.tempUnit);
  return { value: tempFromC(COOLANT_TEMP_C, unit), celsius: COOLANT_TEMP_C, unit, unitLabel: tempLabel(unit), fromGame: false };
}

export type OilPressureReading = {
  /** 0..1 share of the gauge. */
  fraction: number;
  /** False: the game doesn't send oil pressure, so it is simulated from the revs (`oilPressureFraction`). */
  fromGame: boolean;
};

/** Oil pressure, simulated from rpm: a quarter at idle, three quarters from 3500 rpm. Re-renders with the revs. */
export function useOilPressure(): OilPressureReading {
  const fraction = useTelemetryStore((s) =>
    s.packet?.isRaceOn ? oilPressureFraction(s.packet.currentEngineRpm, s.packet.engineIdleRpm) : 0,
  );
  return { fraction, fromGame: false };
}

export type CarBadge = {
  /** Performance class ("A", "S1"…), undefined before a car has been driven. */
  carClass: string | undefined;
  /** PI, undefined before a car has been driven. */
  rating: number | undefined;
  /** Badge colour for the class. */
  color: string;
};

/** Class and PI of the car last driven (kept while paused). */
export function useCarBadge(): CarBadge {
  const rating = useTelemetryStore((s) => s.lastCar?.rating);
  const carClass = rating !== undefined ? classFromPi(rating) : undefined;
  return { carClass, rating, color: classColor(carClass) };
}
