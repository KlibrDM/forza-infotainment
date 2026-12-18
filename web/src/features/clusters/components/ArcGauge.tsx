import { useId } from "react";

import type { DialZone } from "@/features/clusters/components/Dial";
import { angleAt, fractionOf, polar, type Sweep } from "@/features/clusters/lib/gauge";

export type ArcLabel = { value: number; text: string; color?: string };

type ArcGaugeProps = {
  cx: number;
  cy: number;
  /** Outer end of the ticks. */
  radius: number;
  sweep: Sweep;
  min: number;
  max: number;
  value: number;
  /** Equal steps between `min` and `max`; there is one tick more than this. */
  divisions: number;
  /** Values that get a long tick (e.g. ½ and full). */
  majors?: number[];
  /** Ticks in these ranges always take the zone's colour (e.g. a red reserve). */
  zones?: DialZone[];
  /** Length of a tick (towards the centre); major ticks are longer. */
  tickLength?: number;
  majorLength?: number;
  /** Width of a lit tick; unlit ticks are thinner. */
  litWidth?: number;
  litColor?: string;
  dimColor?: string;
  /** Colour of the lit ticks instead of `litColor` (e.g. red while the fuel is in reserve). */
  alertColor?: string;
  alert?: boolean;
  labels?: ArcLabel[];
  /** Radius of the labels' anchor point; inside the ticks when smaller than `radius - majorLength`. */
  labelRadius?: number;
  labelSize?: number;
  /** Which end of the text sits on the anchor: "end" for a gauge on the right (text runs inwards to the left). */
  labelAnchor?: "start" | "middle" | "end";
};

const EPS = 1e-6;

/**
 * A small arc gauge (fuel, temperature) in the style of a car cluster: a row of ticks along an arc, the ones from the
 * start of the sweep up to `value` lit (thick and glowing), the rest thin and dim, with long major ticks and labels.
 * Drawn in SVG units; cheap enough to re-render with every reading.
 */
export function ArcGauge({
  cx,
  cy,
  radius,
  sweep,
  min,
  max,
  value,
  divisions,
  majors = [],
  zones,
  tickLength = radius * 0.06,
  majorLength = radius * 0.09,
  litWidth = radius * 0.019,
  litColor = "#f5f5f5",
  dimColor = "#52525b",
  alertColor = "#ef4444",
  alert = false,
  labels = [],
  labelRadius = radius - majorLength - radius * 0.03,
  labelSize = radius * 0.07,
  labelAnchor = "middle",
}: ArcGaugeProps) {
  const glowId = useId();
  const steps = Math.max(1, Math.round(divisions));
  const level = fractionOf(value, min, max);
  const lit = value > min;

  const ticks = Array.from({ length: steps + 1 }, (_, i) => {
    const f = i / steps;
    const tickValue = min + (max - min) * f;
    const major = majors.some((m) => Math.abs(m - tickValue) < (max - min) * EPS + EPS);
    const zone = zones?.find((z) => tickValue >= z.from - EPS && tickValue <= z.to + EPS);
    const on = lit && f <= level + EPS;
    const color = zone?.color ?? (on ? (alert ? alertColor : litColor) : major ? litColor : dimColor);
    const angle = angleAt(sweep, f);
    const outer = polar(cx, cy, radius, angle);
    const inner = polar(cx, cy, radius - (major ? majorLength : tickLength), angle);
    const width = on ? litWidth : major ? litWidth * 0.55 : litWidth * 0.4;
    return { key: i, on, color, width, outer, inner };
  });
  const line = (t: (typeof ticks)[number]) => (
    <line
      key={t.key}
      x1={t.outer.x}
      y1={t.outer.y}
      x2={t.inner.x}
      y2={t.inner.y}
      stroke={t.color}
      strokeWidth={t.width}
      strokeLinecap={t.on ? "round" : "butt"}
    />
  );

  return (
    <g>
      <defs>
        <filter id={glowId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={litWidth * 0.5} />
        </filter>
      </defs>
      {/* Glow under the lit ticks. */}
      <g filter={`url(#${CSS.escape(glowId)})`} opacity={0.8}>
        {ticks.filter((t) => t.on).map(line)}
      </g>
      {ticks.map(line)}
      {labels.map((label) => {
        const p = polar(cx, cy, labelRadius, angleAt(sweep, fractionOf(label.value, min, max)));
        return (
          <text
            key={label.value}
            x={p.x}
            y={p.y}
            fill={label.color ?? litColor}
            fontSize={labelSize}
            fontWeight={600}
            textAnchor={labelAnchor}
            dominantBaseline="central"
          >
            {label.text}
          </text>
        );
      })}
    </g>
  );
}
