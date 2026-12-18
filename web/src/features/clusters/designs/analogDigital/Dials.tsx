import { useMemo } from "react";

import { DialBezel, DialHub, DialNeedle, DialScale } from "@/features/clusters/components/Dial";
import { DIAL_SWEEP, type DialSpot } from "@/features/clusters/designs/analogDigital/layout";
import { useGear, useRpm, useRpmScale, useSpeed, useSpeedScale } from "@/features/clusters/hooks/useClusterReadings";
import { valueAngle } from "@/features/clusters/lib/gauge";

const RED = "#ff2d2d";
const CAPTION = "#a1a1aa";

const thousands = (rpm: number) => String(rpm / 1000);

/** Needles re-render with every reading; the faces only when the scale changes. */
function RpmNeedle({ spot, max }: { spot: DialSpot; max: number }) {
  const { rpm } = useRpm();
  return (
    <DialNeedle cx={spot.cx} cy={spot.cy} angle={valueAngle(rpm, 0, max, DIAL_SWEEP)} length={spot.r * 0.94} color={RED} />
  );
}

function SpeedNeedle({ spot, max }: { spot: DialSpot; max: number }) {
  const { value } = useSpeed();
  return (
    <DialNeedle cx={spot.cx} cy={spot.cy} angle={valueAngle(value, 0, max, DIAL_SWEEP)} length={spot.r * 0.94} color={RED} />
  );
}

/** The gear in an outlined box, so it doesn't read as one of the scale's numbers. */
function GearReadout({ x, y, size }: { x: number; y: number; size: number }) {
  const gear = useGear();
  const width = size * 1.7;
  const height = size * 1.25;
  return (
    <g>
      <rect
        x={x - width / 2}
        y={y - height / 2}
        width={width}
        height={height}
        rx={size * 0.22}
        fill="#0a0a0a"
        stroke="#52525b"
        strokeWidth={size * 0.05}
      />
      <text x={x} y={y} fill="#f5f5f5" fontSize={size} fontWeight={600} textAnchor="middle" dominantBaseline="central">
        {gear || "–"}
      </text>
    </g>
  );
}

function SpeedReadout({ x, y, size }: { x: number; y: number; size: number }) {
  const { value } = useSpeed();
  return (
    <text
      x={x}
      y={y}
      fill="#f5f5f5"
      fontSize={size}
      fontWeight={500}
      textAnchor="middle"
      dominantBaseline="central"
      style={{ fontVariantNumeric: "tabular-nums" }}
    >
      {Math.round(value)}
    </text>
  );
}

/** Rev counter: scale fitted to the car's maximum rpm, red zone from 90 % of it, gear under the hub. */
export function RpmDial({ spot, disc }: { spot: DialSpot; disc: number }) {
  const { dialMax, labelStep, redline } = useRpmScale();
  const zones = useMemo(() => (redline !== undefined ? [{ from: redline, to: dialMax, color: RED }] : undefined), [redline, dialMax]);
  const { cx, cy, r } = spot;

  return (
    <g>
      <DialBezel cx={cx} cy={cy} r={disc} />
      <DialScale
        cx={cx}
        cy={cy}
        radius={r}
        sweep={DIAL_SWEEP}
        min={0}
        max={dialMax}
        majorStep={labelStep}
        minorDivisions={4}
        labelRadius={r * 0.72}
        labelSize={r * 0.2}
        labelWeight={600}
        formatLabel={thousands}
        zones={zones}
      />
      <text x={cx + r * 0.5} y={cy + r * 0.74} fill={CAPTION} fontSize={r * 0.075} fontWeight={500} textAnchor="middle">
        1/min × 1000
      </text>
      <GearReadout x={cx} y={cy + r * 0.42} size={r * 0.17} />
      <RpmNeedle spot={spot} max={dialMax} />
      <DialHub cx={cx} cy={cy} r={r * 0.15} rimColor={RED} />
    </g>
  );
}

/** Speedometer: end of scale by the car's PI, in the user's unit, with a digital readout under the hub. */
export function SpeedDial({ spot, disc }: { spot: DialSpot; disc: number }) {
  const { dialMax, labelStep, unitLabel } = useSpeedScale();
  const { cx, cy, r } = spot;

  return (
    <g>
      <DialBezel cx={cx} cy={cy} r={disc} />
      <DialScale
        cx={cx}
        cy={cy}
        radius={r}
        sweep={DIAL_SWEEP}
        min={0}
        max={dialMax}
        majorStep={labelStep}
        minorDivisions={2}
        labelRadius={r * 0.76}
        labelSize={r * 0.125}
        labelWeight={600}
      />
      <text x={cx + r * 0.5} y={cy + r * 0.74} fill={CAPTION} fontSize={r * 0.085} fontWeight={500} textAnchor="middle">
        {unitLabel}
      </text>
      <SpeedReadout x={cx} y={cy + r * 0.44} size={r * 0.2} />
      <SpeedNeedle spot={spot} max={dialMax} />
      <DialHub cx={cx} cy={cy} r={r * 0.15} rimColor={RED} />
    </g>
  );
}
