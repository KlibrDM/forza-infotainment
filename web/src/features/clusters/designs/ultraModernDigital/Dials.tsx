import { useId, useMemo } from "react";

import type { DialZone } from "@/features/clusters/components/Dial";
import { CAPTION, INK, ORANGE, RED, type DigitalGauge } from "@/features/clusters/designs/ultraModernDigital/layout";
import { OpenNeedle, OpenScale } from "@/features/clusters/designs/ultraModernDigital/Parts";
import { useRpm, useRpmScale, useSpeed, useSpeedScale } from "@/features/clusters/hooks/useClusterReadings";
import { fractionOf } from "@/features/clusters/lib/gauge";

const thousands = (rpm: number) => String(rpm / 1000);
const plain = (value: number) => String(value);
/**
 * How far towards the map (in `r` from the dial's centre) the digital readouts reach: the speed ends here, the revs
 * start here, each with its unit on the far side, so the digits sit inside the dial rather than over the map.
 */
const READOUT_EDGE = 0.05;

/** A thin line under a digital readout, fading out at both ends. */
function Underline({ x1, x2, y, width }: { x1: number; x2: number; y: number; width: number }) {
  const id = useId();
  return (
    <g>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x1} y1={0} x2={x2} y2={0}>
          <stop offset="0%" stopColor={INK} stopOpacity={0} />
          <stop offset="25%" stopColor={INK} stopOpacity={0.9} />
          <stop offset="75%" stopColor={INK} stopOpacity={0.9} />
          <stop offset="100%" stopColor={INK} stopOpacity={0} />
        </linearGradient>
      </defs>
      <line x1={x1} y1={y} x2={x2} y2={y} stroke={`url(#${CSS.escape(id)})`} strokeWidth={width} />
    </g>
  );
}

function SpeedNeedle({ g, max }: { g: DigitalGauge; max: number }) {
  const { value } = useSpeed();
  return <OpenNeedle g={g} fraction={fractionOf(value, 0, max)} />;
}

function SpeedReadout({ g }: { g: DigitalGauge }) {
  const { value, unitLabel } = useSpeed();
  const y = g.cy + g.r * 0.07;
  return (
    <g style={{ fontVariantNumeric: "tabular-nums" }}>
      <text x={g.cx + g.r * READOUT_EDGE} y={y} fill={INK} fontSize={g.r * 0.32} fontWeight={500} textAnchor="end">
        {Math.round(value)}
      </text>
      <text x={g.cx + g.r * (READOUT_EDGE + 0.03)} y={y} fill={INK} fontSize={g.r * 0.085} fontWeight={500}>
        {unitLabel.toUpperCase()}
      </text>
    </g>
  );
}

/** Speedometer: opens right, towards the map, with the speed in digits where it opens. */
export function SpeedGauge({ g }: { g: DigitalGauge }) {
  const { dialMax, labelStep, unitLabel } = useSpeedScale();
  return (
    <g>
      <OpenScale g={g} max={dialMax} step={labelStep} formatLabel={plain} caption={unitLabel.toUpperCase()} />
      <Underline x1={g.cx - g.r * 0.75} x2={g.cx + g.r * 0.45} y={g.cy + g.r * 0.14} width={g.r * 0.01} />
      <SpeedReadout g={g} />
      <SpeedNeedle g={g} max={dialMax} />
    </g>
  );
}

function RpmNeedle({ g, max }: { g: DigitalGauge; max: number }) {
  const { rpm } = useRpm();
  return <OpenNeedle g={g} fraction={fractionOf(rpm, 0, max)} />;
}

function RpmReadout({ g }: { g: DigitalGauge }) {
  const { rpm } = useRpm();
  const y = g.cy + g.r * 0.07;
  return (
    <g style={{ fontVariantNumeric: "tabular-nums" }}>
      <text x={g.cx - g.r * READOUT_EDGE} y={y} fill={INK} fontSize={g.r * 0.32} fontWeight={500}>
        {(Math.max(0, rpm) / 1000).toFixed(1)}
      </text>
      <text x={g.cx - g.r * (READOUT_EDGE + 0.03)} y={y} fill={CAPTION} fontSize={g.r * 0.065} fontWeight={500} textAnchor="end">
        1/MIN ×1000
      </text>
    </g>
  );
}

/**
 * Rev counter: opens left, towards the map, with the revs in digits where it opens. The outline turns orange a step
 * before the red zone and red in it.
 */
export function RpmGauge({ g }: { g: DigitalGauge }) {
  const { dialMax, labelStep, redline } = useRpmScale();
  const zones = useMemo<DialZone[] | undefined>(
    () =>
      redline !== undefined
        ? [
            { from: Math.max(0, redline - labelStep), to: redline, color: ORANGE },
            { from: redline, to: dialMax, color: RED },
          ]
        : undefined,
    [redline, labelStep, dialMax],
  );
  return (
    <g>
      <OpenScale g={g} max={dialMax} step={labelStep} formatLabel={thousands} caption="1/MIN ×1000" zones={zones} />
      <Underline x1={g.cx - g.r * 0.45} x2={g.cx + g.r * 0.75} y={g.cy + g.r * 0.14} width={g.r * 0.01} />
      <RpmReadout g={g} />
      <RpmNeedle g={g} max={dialMax} />
    </g>
  );
}
