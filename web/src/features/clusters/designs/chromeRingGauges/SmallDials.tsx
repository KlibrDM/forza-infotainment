import { Fuel, Thermometer } from "lucide-react";

import { DialScale, type DialZone } from "@/features/clusters/components/Dial";
import {
  CAPTION,
  FUEL_SWEEP,
  INK,
  OIL_SWEEP,
  RED,
  TEMP_SWEEP,
  type DialSpot,
} from "@/features/clusters/designs/chromeRingGauges/layout";
import { ChromeDial, OilCanIcon, WhiteNeedle } from "@/features/clusters/designs/chromeRingGauges/Parts";
import { useCoolantTemp, useFuel, useOilPressure } from "@/features/clusters/hooks/useClusterReadings";
import { polar, valueAngle, type Sweep } from "@/features/clusters/lib/gauge";
import { FUEL_RESERVE } from "@/features/clusters/lib/scales";

/** The chrome ring's outer radius as a share of a small dial's tick radius. */
const RING = 1.15;
const COOLANT_MIN_C = 50;
const COOLANT_MAX_C = 130;
const FUEL_ZONES: DialZone[] = [{ from: 0, to: FUEL_RESERVE, color: RED }];
const TEMP_ZONES: DialZone[] = [{ from: 120, to: COOLANT_MAX_C, color: RED }];

const oilLabel = (v: number) => (v === 0 ? "L" : v === 1 ? "H" : "");
const fuelLabel = (v: number) => (v === 0 ? "0" : v === 0.5 ? "½" : v === 1 ? "1" : "");
const tempLabel = (c: number) => (c === COOLANT_MIN_C ? "C" : c === COOLANT_MAX_C ? "H" : "");

/** Tick and label sizes shared by the small dials. */
function SmallScale({
  spot,
  sweep,
  min,
  max,
  majorStep,
  minorDivisions,
  formatLabel,
  zones,
}: {
  spot: DialSpot;
  sweep: Sweep;
  min: number;
  max: number;
  majorStep: number;
  minorDivisions: number;
  formatLabel: (v: number) => string;
  zones?: DialZone[];
}) {
  const { cx, cy, r } = spot;
  return (
    <DialScale
      cx={cx}
      cy={cy}
      radius={r}
      sweep={sweep}
      min={min}
      max={max}
      majorStep={majorStep}
      minorDivisions={minorDivisions}
      majorLength={r * 0.18}
      minorLength={r * 0.1}
      majorWidth={r * 0.05}
      minorWidth={r * 0.032}
      labelRadius={r * 0.64}
      labelSize={r * 0.2}
      labelWeight={400}
      formatLabel={formatLabel}
      color={INK}
      zones={zones}
    />
  );
}

/**
 * Oil pressure, L to H over the top. Forza sends no oil pressure, so it is simulated from the revs: a quarter at idle,
 * rising to three quarters at 3500 rpm (`useOilPressure`).
 */
export function OilDial({ spot }: { spot: DialSpot }) {
  const { fraction } = useOilPressure();
  const { cx, cy, r } = spot;
  const icon = r * 0.34;
  return (
    <g>
      <ChromeDial spot={spot} size={RING} />
      <SmallScale spot={spot} sweep={OIL_SWEEP} min={0} max={1} majorStep={0.5} minorDivisions={5} formatLabel={oilLabel} />
      <OilCanIcon x={cx - icon / 2} y={cy - r * 0.55} size={icon} color={CAPTION} />
      <WhiteNeedle spot={spot} angle={valueAngle(fraction, 0, 1, OIL_SWEEP)} length={0.88} width={0.065} />
    </g>
  );
}

/** Fuel, empty at the bottom to full at the upper left, with a red reserve. */
export function FuelDial({ spot }: { spot: DialSpot }) {
  const { level } = useFuel();
  const { cx, cy, r } = spot;
  const icon = r * 0.3;
  const at = polar(cx, cy, r * 0.45, 0);
  return (
    <g>
      <ChromeDial spot={spot} size={RING} />
      <SmallScale spot={spot} sweep={FUEL_SWEEP} min={0} max={1} majorStep={0.5} minorDivisions={4} formatLabel={fuelLabel} zones={FUEL_ZONES} />
      <Fuel x={at.x - icon / 2} y={at.y - icon / 2} width={icon} height={icon} color={CAPTION} strokeWidth={2} />
      <WhiteNeedle spot={spot} angle={valueAngle(level, 0, 1, FUEL_SWEEP)} length={0.88} width={0.065} />
    </g>
  );
}

/** Coolant, C at the bottom to H at the upper right. Forza sends no coolant temperature: it sits at a normal 90 °C. */
export function TempDial({ spot }: { spot: DialSpot }) {
  const { celsius } = useCoolantTemp();
  const { cx, cy, r } = spot;
  const icon = r * 0.3;
  const at = polar(cx, cy, r * 0.45, 0);
  return (
    <g>
      <ChromeDial spot={spot} size={RING} />
      <SmallScale
        spot={spot}
        sweep={TEMP_SWEEP}
        min={COOLANT_MIN_C}
        max={COOLANT_MAX_C}
        majorStep={40}
        minorDivisions={4}
        formatLabel={tempLabel}
        zones={TEMP_ZONES}
      />
      <Thermometer x={at.x - icon / 2} y={at.y - icon / 2} width={icon} height={icon} color={CAPTION} strokeWidth={2} />
      <WhiteNeedle spot={spot} angle={valueAngle(celsius, COOLANT_MIN_C, COOLANT_MAX_C, TEMP_SWEEP)} length={0.88} width={0.065} />
    </g>
  );
}
