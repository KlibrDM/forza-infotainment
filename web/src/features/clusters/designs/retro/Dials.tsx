import { useMemo } from "react";

import { DialScale, type DialZone } from "@/features/clusters/components/Dial";
import { CAPTION, DIAL_SWEEP, INK, RED, type GaugeSpot } from "@/features/clusters/designs/retro/layout";
import { RetroNeedle, Comb, GaugeWell } from "@/features/clusters/designs/retro/Parts";
import { useGear, useRpm, useRpmScale, useSpeed, useSpeedScale } from "@/features/clusters/hooks/useClusterReadings";
import { valueAngle } from "@/features/clusters/lib/gauge";
import { useClock } from "@/hooks/useClock";

const hideZero = (value: number) => (value === 0 ? "" : String(value));
const hundreds = (rpm: number) => String(rpm / 100);

/** A small rectangular LCD window, dark characters on grey-green glass. */
function Lcd({ spot, text }: { spot: GaugeSpot; text: string }) {
  const { cx, cy, r } = spot;
  const width = r * 0.6;
  const height = r * 0.21;
  const y = cy + r * 0.56;
  return (
    <g>
      <rect
        x={cx - width / 2}
        y={y - height / 2}
        width={width}
        height={height}
        rx={r * 0.02}
        fill="#7f8b77"
        stroke="#1a1a1a"
        strokeWidth={r * 0.02}
      />
      <rect x={cx - width / 2} y={y - height / 2} width={width} height={height * 0.18} rx={r * 0.02} fill="#000" opacity={0.14} />
      <text
        x={cx}
        y={y + height * 0.04}
        fill="#161c14"
        fontSize={height * 0.7}
        fontWeight={600}
        textAnchor="middle"
        dominantBaseline="central"
        style={{ fontVariantNumeric: "tabular-nums", letterSpacing: "0.06em" }}
      >
        {text}
      </text>
    </g>
  );
}

function SpeedNeedle({ spot, max }: { spot: GaugeSpot; max: number }) {
  const { value } = useSpeed();
  return <RetroNeedle cx={spot.cx} cy={spot.cy} angle={valueAngle(value, 0, max, DIAL_SWEEP)} length={spot.r * 0.95} />;
}

function RpmNeedle({ spot, max }: { spot: GaugeSpot; max: number }) {
  const { rpm } = useRpm();
  return <RetroNeedle cx={spot.cx} cy={spot.cy} angle={valueAngle(rpm, 0, max, DIAL_SWEEP)} length={spot.r * 0.95} />;
}

/** The speedometer's LCD shows the gear (the original's odometer, which Forza doesn't send). */
function GearLcd({ spot }: { spot: GaugeSpot }) {
  const gear = useGear();
  return <Lcd spot={spot} text={gear || "–"} />;
}

function ClockLcd({ spot }: { spot: GaugeSpot }) {
  const now = useClock();
  return <Lcd spot={spot} text={now.format("HH:mm")} />;
}

/** Speedometer: end of scale by the car's PI, numbers every step but 0, the gear in its LCD window. */
export function SpeedDial({ spot }: { spot: GaugeSpot }) {
  const { dialMax, labelStep, unitLabel } = useSpeedScale();
  const { cx, cy, r } = spot;

  return (
    <g>
      <GaugeWell spot={spot} size={1.08} />
      <DialScale
        cx={cx}
        cy={cy}
        radius={r}
        sweep={DIAL_SWEEP}
        min={0}
        max={dialMax}
        majorStep={labelStep}
        minorDivisions={2}
        majorLength={r * 0.13}
        minorLength={r * 0.07}
        majorWidth={r * 0.022}
        minorWidth={r * 0.014}
        labelRadius={r * 0.7}
        labelSize={r * 0.15}
        formatLabel={hideZero}
        color={INK}
      />
      <text x={cx} y={cy - r * 0.2} fill={CAPTION} fontSize={r * 0.08} textAnchor="middle" dominantBaseline="central">
        {unitLabel}
      </text>
      <GearLcd spot={spot} />
      <SpeedNeedle spot={spot} max={dialMax} />
    </g>
  );
}

/** Rev counter: fitted to the car's maximum rpm, numbers in hundreds ("1/min x 100"), a clock in its LCD window. */
export function RpmDial({ spot }: { spot: GaugeSpot }) {
  const { dialMax, labelStep, redline } = useRpmScale();
  const zones = useMemo<DialZone[] | undefined>(
    () => (redline !== undefined ? [{ from: redline, to: dialMax, color: RED }] : undefined),
    [redline, dialMax],
  );
  const { cx, cy, r } = spot;

  return (
    <g>
      <GaugeWell spot={spot} size={1.08} />
      {redline !== undefined && (
        <Comb
          spot={spot}
          sweep={DIAL_SWEEP}
          min={0}
          max={dialMax}
          from={redline}
          to={dialMax}
          bars={Math.min(30, Math.max(6, Math.round((dialMax - redline) / 100)))}
          color={RED}
        />
      )}
      <DialScale
        cx={cx}
        cy={cy}
        radius={r}
        sweep={DIAL_SWEEP}
        min={0}
        max={dialMax}
        majorStep={labelStep}
        minorDivisions={2}
        majorLength={r * 0.13}
        minorLength={r * 0.07}
        majorWidth={r * 0.022}
        minorWidth={r * 0.014}
        labelRadius={r * 0.7}
        labelSize={r * 0.16}
        formatLabel={hundreds}
        color={INK}
        zones={zones}
      />
      <text x={cx} y={cy - r * 0.2} fill={CAPTION} fontSize={r * 0.08} textAnchor="middle" dominantBaseline="central">
        1/min x 100
      </text>
      <ClockLcd spot={spot} />
      <RpmNeedle spot={spot} max={dialMax} />
    </g>
  );
}
