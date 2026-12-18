import { memo, useId, useMemo } from "react";

import { buildTicks, fractionOf, angleAt, polar, type Sweep } from "@/features/clusters/lib/gauge";

/** A coloured part of a scale, e.g. the red zone of a rev counter. Ticks and labels inside it take its colour. */
export type DialZone = { from: number; to: number; color: string };

type DialScaleProps = {
  cx: number;
  cy: number;
  /** Outer end of the ticks. */
  radius: number;
  sweep: Sweep;
  min: number;
  max: number;
  /** Value step between labelled (major) ticks. */
  majorStep: number;
  /** Parts each major step is split into by minor ticks (1 = no minor ticks). */
  minorDivisions?: number;
  majorLength?: number;
  minorLength?: number;
  majorWidth?: number;
  minorWidth?: number;
  /** Radius of the label centres; no labels when undefined. */
  labelRadius?: number;
  labelSize?: number;
  labelWeight?: number;
  /** Label text for a major tick value (defaults to the value). Keep it stable (module level or memoised). */
  formatLabel?: (value: number) => string;
  color?: string;
  /** Keep stable (module level or memoised): the scale only redraws when its props change. */
  zones?: DialZone[];
};

const defaultFormat = (value: number) => String(value);

/**
 * Ticks and numbers of a round dial, drawn in SVG units. Memoised: it redraws only when its props change, not with
 * every telemetry update, so keep object and function props stable.
 */
export const DialScale = memo(function DialScale({
  cx,
  cy,
  radius,
  sweep,
  min,
  max,
  majorStep,
  minorDivisions = 2,
  majorLength = radius * 0.11,
  minorLength = radius * 0.055,
  majorWidth = radius * 0.018,
  minorWidth = radius * 0.009,
  labelRadius,
  labelSize = radius * 0.15,
  labelWeight = 500,
  formatLabel = defaultFormat,
  color = "#f5f5f5",
  zones,
}: DialScaleProps) {
  const ticks = useMemo(() => buildTicks(min, max, majorStep, minorDivisions), [min, max, majorStep, minorDivisions]);
  const colorOf = (value: number) => zones?.find((z) => value >= z.from && value <= z.to)?.color ?? color;

  return (
    <g>
      {ticks.map(({ value, major }) => {
        const angle = angleAt(sweep, fractionOf(value, min, max));
        const outer = polar(cx, cy, radius, angle);
        const inner = polar(cx, cy, radius - (major ? majorLength : minorLength), angle);
        return (
          <line
            key={value}
            x1={outer.x}
            y1={outer.y}
            x2={inner.x}
            y2={inner.y}
            stroke={colorOf(value)}
            strokeWidth={major ? majorWidth : minorWidth}
            strokeLinecap="butt"
          />
        );
      })}
      {labelRadius !== undefined &&
        ticks
          .filter((t) => t.major)
          .map(({ value }) => {
            const p = polar(cx, cy, labelRadius, angleAt(sweep, fractionOf(value, min, max)));
            return (
              <text
                key={value}
                x={p.x}
                y={p.y}
                fill={colorOf(value)}
                fontSize={labelSize}
                fontWeight={labelWeight}
                textAnchor="middle"
                dominantBaseline="central"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {formatLabel(value)}
              </text>
            );
          })}
    </g>
  );
});

/**
 * A needle pointing at `angle` (degrees, 0 = up, clockwise), with a soft glow. Turned with an SVG transform on every
 * update, without CSS transitions: readings already arrive once per animation frame.
 */
export function DialNeedle({
  cx,
  cy,
  angle,
  length,
  tail = length * 0.12,
  width = length * 0.035,
  color = "#ff2d2d",
  glow = true,
}: {
  cx: number;
  cy: number;
  angle: number;
  /** From the centre to the tip. */
  length: number;
  /** Length behind the centre. */
  tail?: number;
  /** Width at the base (it tapers to the tip). */
  width?: number;
  color?: string;
  glow?: boolean;
}) {
  const filterId = useId();
  const half = width / 2;
  // Drawn pointing up from (cx, cy), then rotated.
  const points = [
    `${cx - half},${cy + tail}`,
    `${cx + half},${cy + tail}`,
    `${cx + half * 0.35},${cy - length}`,
    `${cx - half * 0.35},${cy - length}`,
  ].join(" ");

  return (
    <g transform={`rotate(${angle} ${cx} ${cy})`}>
      {glow && (
        <defs>
          <filter id={filterId} x="-200%" y="-20%" width="500%" height="140%">
            <feGaussianBlur stdDeviation={width * 0.6} />
          </filter>
        </defs>
      )}
      {glow && <polygon points={points} fill={color} opacity={0.75} filter={`url(#${CSS.escape(filterId)})`} />}
      <polygon points={points} fill={color} />
    </g>
  );
}

/** The cap over the needle's pivot: a dark disc with a coloured rim glow. */
export function DialHub({
  cx,
  cy,
  r,
  rimColor = "#ff2d2d",
  fill = "#050505",
}: {
  cx: number;
  cy: number;
  r: number;
  rimColor?: string;
  fill?: string;
}) {
  const gradientId = useId();
  return (
    <g>
      <defs>
        <radialGradient id={gradientId}>
          <stop offset="55%" stopColor={rimColor} stopOpacity={0.55} />
          <stop offset="100%" stopColor={rimColor} stopOpacity={0} />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r * 1.45} fill={`url(#${CSS.escape(gradientId)})`} />
      <circle cx={cx} cy={cy} r={r} fill={fill} stroke="#2a2a2a" strokeWidth={r * 0.06} />
    </g>
  );
}

/**
 * The dial's backing: an opaque disc (it hides whatever lies under the gauge, such as a map) with a metallic bezel.
 */
export function DialBezel({
  cx,
  cy,
  r,
  bezelWidth = r * 0.025,
  fill = "#030303",
}: {
  cx: number;
  cy: number;
  r: number;
  bezelWidth?: number;
  fill?: string;
}) {
  const gradientId = useId();
  return (
    <g>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d4d4d8" />
          <stop offset="45%" stopColor="#52525b" />
          <stop offset="100%" stopColor="#a1a1aa" />
        </linearGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r} fill={fill} />
      <circle cx={cx} cy={cy} r={r - bezelWidth / 2} fill="none" stroke={`url(#${CSS.escape(gradientId)})`} strokeWidth={bezelWidth} />
    </g>
  );
}
