import { useId, useMemo } from "react";

import { DialNeedle } from "@/features/clusters/components/Dial";
import { NEEDLE, type GaugeSpot } from "@/features/clusters/designs/retro/layout";
import { angleAt, fractionOf, polar, type Sweep } from "@/features/clusters/lib/gauge";

/** A needle with a small black cap over its pivot. `width` is its base width as a share of its length. */
export function RetroNeedle({
  cx,
  cy,
  angle,
  length,
  width = 0.04,
}: {
  cx: number;
  cy: number;
  angle: number;
  length: number;
  width?: number;
}) {
  return (
    <g>
      <DialNeedle cx={cx} cy={cy} angle={angle} length={length} tail={length * 0.2} width={length * width} color={NEEDLE} glow={false} />
      <circle cx={cx} cy={cy} r={length * 0.075} fill="#0b0b0b" stroke="#2c2c2c" strokeWidth={length * 0.01} />
    </g>
  );
}

/**
 * The round near-black well a gauge is printed in, a shade darker than the grey face, with a dull grey outline
 * (lighter at the bottom, where the light catches it). `size` is the outline's radius as a share of the gauge's tick radius.
 */
export function GaugeWell({ spot, size }: { spot: GaugeSpot; size: number }) {
  const gradientId = useId();
  const radius = spot.r * size;
  const width = spot.r * 0.035;
  return (
    <g>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0%" stopColor="#353535" />
          <stop offset="100%" stopColor="#707070" />
        </linearGradient>
      </defs>
      <circle cx={spot.cx} cy={spot.cy} r={radius} fill="#121212" stroke={`url(#${CSS.escape(gradientId)})`} strokeWidth={width} />
    </g>
  );
}

/**
 * A band of short, dense bars on the outside of a scale, from `from` to `to`: the red zone of the rev counter, the
 * reserve of the fuel gauge, the cold end of the coolant gauge.
 */
export function Comb({
  spot,
  sweep,
  min,
  max,
  from,
  to,
  bars,
  color,
}: {
  spot: GaugeSpot;
  sweep: Sweep;
  min: number;
  max: number;
  from: number;
  to: number;
  /** Number of gaps between bars. */
  bars: number;
  color: string;
}) {
  const lines = useMemo(
    () =>
      Array.from({ length: bars + 1 }, (_, i) => {
        const angle = angleAt(sweep, fractionOf(from + ((to - from) * i) / bars, min, max));
        return { angle, outer: polar(spot.cx, spot.cy, spot.r, angle), inner: polar(spot.cx, spot.cy, spot.r * 0.86, angle) };
      }),
    [spot, sweep, min, max, from, to, bars],
  );
  return (
    <g>
      {lines.map(({ angle, outer, inner }) => (
        <line key={angle} x1={outer.x} y1={outer.y} x2={inner.x} y2={inner.y} stroke={color} strokeWidth={spot.r * 0.018} />
      ))}
    </g>
  );
}
