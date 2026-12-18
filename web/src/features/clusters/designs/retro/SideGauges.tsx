import { Fuel, Thermometer } from "lucide-react";
import { useMemo } from "react";

import { DialScale, type DialZone } from "@/features/clusters/components/Dial";
import { CAPTION, INK, RED, SIDE_SWEEP, type GaugeSpot } from "@/features/clusters/designs/retro/layout";
import { RetroNeedle, Comb, GaugeWell } from "@/features/clusters/designs/retro/Parts";
import { useCoolantTemp, useFuel } from "@/features/clusters/hooks/useClusterReadings";
import { valueAngle } from "@/features/clusters/lib/gauge";
import { FUEL_RESERVE } from "@/features/clusters/lib/scales";
import { tempFromC } from "@/lib/format";

const COOLANT_MIN_C = 50;
const COOLANT_MAX_C = 130;
/** The hatched cold end, below 60 °C. */
const COOLANT_COLD_C = 60;
const COOLANT_ZONES: DialZone[] = [{ from: 120, to: COOLANT_MAX_C, color: RED }];
const FUEL_ZONES: DialZone[] = [{ from: 0, to: FUEL_RESERVE, color: RED }];

const fuelLabel = (value: number) => (value === 0.5 ? "1/2" : value === 1 ? "1/1" : "");

/** The scale of a small gauge: ticks round the top of its well, labels inside them. */
function SmallScale({
  spot,
  min,
  max,
  majorStep,
  formatLabel,
  zones,
}: {
  spot: GaugeSpot;
  min: number;
  max: number;
  majorStep: number;
  formatLabel: (value: number) => string;
  zones: DialZone[];
}) {
  const { cx, cy, r } = spot;
  return (
    <DialScale
      cx={cx}
      cy={cy}
      radius={r}
      sweep={SIDE_SWEEP}
      min={min}
      max={max}
      majorStep={majorStep}
      minorDivisions={2}
      majorLength={r * 0.17}
      minorLength={r * 0.1}
      majorWidth={r * 0.035}
      minorWidth={r * 0.022}
      labelRadius={r * 0.66}
      labelSize={r * 0.19}
      formatLabel={formatLabel}
      color={INK}
      zones={zones}
    />
  );
}

/**
 * Coolant gauge: 50 to 130 °C over the top of a small round dial, hatched at the cold end, numbered at 70 and 110, red
 * at the hot end. Forza sends no coolant temperature, so it reads a normal 90 °C.
 */
export function CoolantGauge({ spot }: { spot: GaugeSpot }) {
  const { celsius, unit, unitLabel } = useCoolantTemp();
  const formatLabel = useMemo(
    () => (c: number) => (c === 70 || c === 110 ? String(Math.round(tempFromC(c, unit))) : ""),
    [unit],
  );
  const { cx, cy, r } = spot;
  const icon = r * 0.3;

  return (
    <g>
      <GaugeWell spot={spot} size={1.15} />
      <Comb spot={spot} sweep={SIDE_SWEEP} min={COOLANT_MIN_C} max={COOLANT_MAX_C} from={COOLANT_MIN_C} to={COOLANT_COLD_C} bars={4} color={INK} />
      <SmallScale
        spot={spot}
        min={COOLANT_MIN_C}
        max={COOLANT_MAX_C}
        majorStep={20}
        formatLabel={formatLabel}
        zones={COOLANT_ZONES}
      />
      <Thermometer x={cx + r * 0.28} y={cy + r * 0.3} width={icon} height={icon} color={CAPTION} strokeWidth={2} />
      <text x={cx + r * 0.58} y={cy + r * 0.38} fill={CAPTION} fontSize={r * 0.13} dominantBaseline="central">
        {unitLabel}
      </text>
      <RetroNeedle cx={cx} cy={cy} angle={valueAngle(celsius, COOLANT_MIN_C, COOLANT_MAX_C, SIDE_SWEEP)} length={r * 0.92} width={0.07} />
    </g>
  );
}

/** Fuel gauge: empty on the left with a hatched red reserve, "1/2" and "1/1" marked, the pump below on the left. */
export function FuelGauge({ spot }: { spot: GaugeSpot }) {
  const { level } = useFuel();
  const { cx, cy, r } = spot;
  const icon = r * 0.3;

  return (
    <g>
      <GaugeWell spot={spot} size={1.15} />
      <Comb spot={spot} sweep={SIDE_SWEEP} min={0} max={1} from={0} to={FUEL_RESERVE} bars={4} color={RED} />
      <SmallScale spot={spot} min={0} max={1} majorStep={0.25} formatLabel={fuelLabel} zones={FUEL_ZONES} />
      <Fuel x={cx - r * 0.28 - icon} y={cy + r * 0.3} width={icon} height={icon} color={CAPTION} strokeWidth={2} />
      <RetroNeedle cx={cx} cy={cy} angle={valueAngle(level, 0, 1, SIDE_SWEEP)} length={r * 0.92} width={0.07} />
    </g>
  );
}
