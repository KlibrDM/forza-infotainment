import { DialScale } from "@/features/clusters/components/Dial";
import { CAPTION, INK, MAIN_SWEEP, RED, type DialSpot } from "@/features/clusters/designs/chromeRingGauges/layout";
import { ChromeDial, WhiteNeedle } from "@/features/clusters/designs/chromeRingGauges/Parts";
import { useGear, useRpm, useRpmScale, useSpeed, useSpeedScale } from "@/features/clusters/hooks/useClusterReadings";
import { arcPath, valueAngle } from "@/features/clusters/lib/gauge";
import type { StageRect } from "@/features/clusters/lib/stage";

/** The chrome ring's outer radius as a share of a big dial's tick radius. */
const RING = 1.12;

const thousands = (rpm: number) => String(rpm / 1000);

/** Tick and label sizes shared by both big dials. */
function MainScale({ spot, max, step, formatLabel }: { spot: DialSpot; max: number; step: number; formatLabel?: (v: number) => string }) {
  const { cx, cy, r } = spot;
  return (
    <DialScale
      cx={cx}
      cy={cy}
      radius={r}
      sweep={MAIN_SWEEP}
      min={0}
      max={max}
      majorStep={step}
      minorDivisions={4}
      majorLength={r * 0.14}
      minorLength={r * 0.07}
      majorWidth={r * 0.024}
      minorWidth={r * 0.012}
      labelRadius={r * 0.71}
      labelSize={r * 0.15}
      labelWeight={400}
      formatLabel={formatLabel}
      color={INK}
    />
  );
}

function RpmNeedle({ spot, max }: { spot: DialSpot; max: number }) {
  const { rpm } = useRpm();
  return <WhiteNeedle spot={spot} angle={valueAngle(rpm, 0, max, MAIN_SWEEP)} />;
}

function SpeedNeedle({ spot, max }: { spot: DialSpot; max: number }) {
  const { value } = useSpeed();
  return <WhiteNeedle spot={spot} angle={valueAngle(value, 0, max, MAIN_SWEEP)} />;
}

/** Rev counter: 0 at the bottom, numbers in thousands, the red zone as a solid red band behind the ticks. */
export function RpmDial({ spot }: { spot: DialSpot }) {
  const { dialMax, labelStep, redline } = useRpmScale();
  const { cx, cy, r } = spot;
  const band = r * 0.14;

  return (
    <g>
      <ChromeDial spot={spot} size={RING} />
      {redline !== undefined && (
        <path
          d={arcPath(cx, cy, r - band / 2, valueAngle(redline, 0, dialMax, MAIN_SWEEP), valueAngle(dialMax, 0, dialMax, MAIN_SWEEP))}
          fill="none"
          stroke={RED}
          strokeWidth={band}
        />
      )}
      <MainScale spot={spot} max={dialMax} step={labelStep} formatLabel={thousands} />
      <text x={cx} y={cy - r * 0.36} fill={CAPTION} fontSize={r * 0.07} textAnchor="middle" dominantBaseline="central">
        x1000r/min
      </text>
      <RpmNeedle spot={spot} max={dialMax} />
    </g>
  );
}

/** Speedometer: one scale in the user's unit, 0 at the bottom, end of scale by the car's PI. */
export function SpeedDial({ spot }: { spot: DialSpot }) {
  const { dialMax, labelStep, unitLabel } = useSpeedScale();
  const { cx, cy, r } = spot;

  return (
    <g>
      <ChromeDial spot={spot} size={RING} />
      <MainScale spot={spot} max={dialMax} step={labelStep} />
      <text x={cx} y={cy - r * 0.36} fill={CAPTION} fontSize={r * 0.08} textAnchor="middle" dominantBaseline="central">
        {unitLabel}
      </text>
      <SpeedNeedle spot={spot} max={dialMax} />
    </g>
  );
}

/** The gear, in a small dark window between the dials. */
export function GearWindow({ rect }: { rect: StageRect }) {
  const gear = useGear();
  const { x, y, width, height } = rect;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={height * 0.14} fill="#050506" stroke="#27272a" strokeWidth={height * 0.03} />
      <text
        x={x + width / 2}
        y={y + height / 2}
        fill={INK}
        fontSize={height * 0.62}
        textAnchor="middle"
        dominantBaseline="central"
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {gear || "–"}
      </text>
    </g>
  );
}
