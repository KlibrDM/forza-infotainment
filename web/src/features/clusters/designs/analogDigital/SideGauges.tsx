import { Fuel, Thermometer } from "lucide-react";
import { useMemo } from "react";

import { ArcGauge, type ArcLabel } from "@/features/clusters/components/ArcGauge";
import type { DialZone } from "@/features/clusters/components/Dial";
import { COOLANT_SWEEP, FUEL_SWEEP, type DialSpot } from "@/features/clusters/designs/analogDigital/layout";
import { useCoolantTemp, useFuel } from "@/features/clusters/hooks/useClusterReadings";
import { angleAt, polar, type Sweep } from "@/features/clusters/lib/gauge";
import { FUEL_RESERVE } from "@/features/clusters/lib/scales";
import { tempFromC } from "@/lib/format";

const HOT = "#ff6a00";
const RESERVE = "#ff3b1f";
const COOLANT_MIN_C = 50;
const COOLANT_MAX_C = 130;

type Props = {
  spot: DialSpot;
  /** Outer end of the ticks. */
  radius: number;
  /** Where the labels sit, inside the ticks (between them and the dial). */
  labelRadius: number;
  labelSize: number;
  /** Where the icon's centre sits, inside the labels. */
  iconRadius: number;
};

/** Where the icons sit along their arc (0 = bottom label, 0.5 = middle label). */
const ICON_POSITION = 0.22;

/** The gauge's icon, inside the labels, low on the arc (between the bottom and middle labels). */
function ArcIcon({ spot, sweep, radius, size, Icon }: { spot: DialSpot; sweep: Sweep; radius: number; size: number; Icon: typeof Fuel }) {
  const p = polar(spot.cx, spot.cy, radius, angleAt(sweep, ICON_POSITION));
  return <Icon x={p.x - size / 2} y={p.y - size / 2} width={size} height={size} color="#e4e4e7" strokeWidth={2} />;
}

const COOLANT_ZONES: DialZone[] = [{ from: 125, to: COOLANT_MAX_C, color: HOT }];

/**
 * Coolant arc round the lower left of the rev counter: cold at the bottom, hot (orange) at the top, ticks lit up to the
 * temperature. Forza sends no coolant temperature, so it reads a normal 90 °C.
 */
export function CoolantGauge({ spot, radius, labelRadius, labelSize, iconRadius }: Props) {
  const { celsius, unit } = useCoolantTemp();
  const labels = useMemo<ArcLabel[]>(
    () =>
      [COOLANT_MIN_C, 90, COOLANT_MAX_C].map((c) => ({
        value: c,
        text: String(Math.round(tempFromC(c, unit))),
        color: c === COOLANT_MAX_C ? HOT : undefined,
      })),
    [unit],
  );

  return (
    <g>
      <ArcGauge
        cx={spot.cx}
        cy={spot.cy}
        radius={radius}
        sweep={COOLANT_SWEEP}
        min={COOLANT_MIN_C}
        max={COOLANT_MAX_C}
        value={celsius}
        divisions={16}
        majors={[COOLANT_MIN_C, 90, COOLANT_MAX_C]}
        zones={COOLANT_ZONES}
        labels={labels}
        labelRadius={labelRadius}
        labelSize={labelSize}
        labelAnchor="start"
      />
      <ArcIcon spot={spot} sweep={COOLANT_SWEEP} radius={iconRadius} size={labelSize * 1.3} Icon={Thermometer} />
    </g>
  );
}

const FUEL_LABELS: ArcLabel[] = [
  { value: 0, text: "R", color: RESERVE },
  { value: 0.5, text: "1/2" },
  { value: 1, text: "1/1" },
];
const FUEL_ZONES: DialZone[] = [{ from: 0, to: FUEL_RESERVE, color: RESERVE }];

/**
 * Fuel arc round the lower right of the speedometer: empty (R, red) at the bottom, full at the top, ticks lit up to the
 * level; all lit ticks turn red in reserve.
 */
export function FuelGauge({ spot, radius, labelRadius, labelSize, iconRadius }: Props) {
  const { level, reserve } = useFuel();
  return (
    <g>
      <ArcGauge
        cx={spot.cx}
        cy={spot.cy}
        radius={radius}
        sweep={FUEL_SWEEP}
        min={0}
        max={1}
        value={level}
        divisions={16}
        majors={[0.5, 1]}
        zones={FUEL_ZONES}
        alert={reserve}
        alertColor={RESERVE}
        labels={FUEL_LABELS}
        labelRadius={labelRadius}
        labelSize={labelSize}
        labelAnchor="end"
      />
      <ArcIcon spot={spot} sweep={FUEL_SWEEP} radius={iconRadius} size={labelSize * 1.3} Icon={Fuel} />
    </g>
  );
}
