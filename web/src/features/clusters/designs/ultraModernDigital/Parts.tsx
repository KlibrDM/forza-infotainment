import { memo, useId, useMemo } from "react";

import type { DialZone } from "@/features/clusters/components/Dial";
import { CAPTION, INK, RED, type DigitalGauge } from "@/features/clusters/designs/ultraModernDigital/layout";
import {
  bandPoints,
  DIAL,
  leaningBandPoints,
  place,
  placedPoints,
  SCALE_END,
  SCALE_START,
  scaleLength,
  tickAt,
} from "@/features/clusters/designs/ultraModernDigital/shape";
import { buildTicks, fractionOf, polylinePath, type Point } from "@/features/clusters/lib/gauge";

// Depths inwards from the outline, in `r`, as measured on the real cluster.
/** Ticks: from the outline to here (along their lean). */
const TICK_LENGTH = 0.24;
/** The red band starts just past the tick ends, under the numbers: solid, then halftone dots fading out. */
const RED_FROM = 0.28;
const RED_SOLID = 0.1;
const RED_DOTS = 0.15;
/** The outline's second, outer strand. */
const OUTER_STRAND = -0.024;
/**
 * The red band runs from the 0 to 88 % of the scale (shares of the scale), narrowing to a thin line at both ends:
 * gradually over the first `RED_TAPER_START` (towards the 0) and over the last `RED_TAPER_END`.
 */
const RED_START = 0;
const RED_END = 0.88;
const RED_TAPER_START = 0.3;
const RED_TAPER_END = 0.16;
/** The band's width at its very ends, as a share of its full width. */
const RED_TIP = 0.08;
/**
 * Edges deep inside the outline follow it smoothed over this many times their depth, so they round its tight corners
 * off instead of folding over themselves there (the real cluster's red band is rounder than its outline, too).
 */
const EDGE_SMOOTHING = 1.5;
const smoothingFor = (depth: number) => EDGE_SMOOTHING * depth;

const FACE = "#382c30";
const TICK_ZONE = "#0d0c11";
/** The solid red is brighter in its outer half. */
const RED_FILL = ["#f04a26", "#c93c1d"];
const RED_EDGE = "#ff6a48";
const DOT = "#e34b2c";
/** Halftone dot radii, in `r`, from the solid red inwards, and their spacing. */
const DOT_SIZES = [0.0095, 0.0068, 0.0042];
const DOT_SPACING = 0.028;

const urlOf = (id: string) => `url(#${CSS.escape(id)})`;
const pathOf = (points: Point[], close = false) => polylinePath(points, close);

/**
 * How much of the red band's width is left at arc length `s`: it narrows to a thin line towards both ends, easing in
 * and out (smoothstep) so its edges don't kink where the narrowing starts.
 */
function redTaper(s: number): number {
  const f = (s - SCALE_START) / (SCALE_END - SCALE_START);
  const e = Math.max(0, Math.min(1, (f - RED_START) / RED_TAPER_START, (RED_END - f) / RED_TAPER_END));
  return RED_TIP + (1 - RED_TIP) * e * e * (3 - 2 * e);
}

/** A horizontal gradient from opaque to clear towards the map, between `from` and `to` (in `r` from the centre). */
function OpenFade({ id, g, from, to, color = "white" }: { id: string; g: DigitalGauge; from: number; to: number; color?: string }) {
  const a = place(g, { x: from, y: 0 });
  const b = place(g, { x: to, y: 0 });
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={a.x} y1={0} x2={b.x} y2={0}>
      <stop offset="0%" stopColor={color} stopOpacity={1} />
      <stop offset="100%" stopColor={color} stopOpacity={0} />
    </linearGradient>
  );
}

/** The red band under the numbers: solid with a bright outer edge, then rows of shrinking dots. */
function RedBand({ g }: { g: DigitalGauge }) {
  const ids = { dots: [useId(), useId(), useId()] };
  const from = scaleLength(RED_START);
  const to = scaleLength(RED_END);
  const depth = (k: number) => (s: number) => RED_FROM + k * redTaper(s);
  // The band between depths `k0` and `k1` past the band's start, each edge smoothed for its full depth.
  const band = (k0: number, k1: number) =>
    pathOf(bandPoints(g, DIAL, from, to, depth(k0), depth(k1), [smoothingFor(RED_FROM + k0), smoothingFor(RED_FROM + k1)]), true);
  const spacing = g.r * DOT_SPACING;

  return (
    <g>
      <defs>
        {DOT_SIZES.map((size, i) => (
          <pattern key={size} id={ids.dots[i]} width={spacing} height={spacing} patternUnits="userSpaceOnUse">
            <circle cx={spacing / 2} cy={spacing / 2} r={g.r * size} fill={DOT} />
          </pattern>
        ))}
      </defs>
      <path d={band(0, RED_SOLID / 2)} fill={RED_FILL[0]} />
      <path d={band(RED_SOLID / 2, RED_SOLID)} fill={RED_FILL[1]} />
      {DOT_SIZES.map((size, i) => (
        <path key={size} d={band(RED_SOLID + (RED_DOTS * i) / 3, RED_SOLID + (RED_DOTS * (i + 1)) / 3)} fill={urlOf(ids.dots[i])} />
      ))}
      <path
        d={pathOf(placedPoints(g, DIAL, from, to, RED_FROM + 0.008, smoothingFor(RED_FROM)))}
        fill="none"
        stroke={RED_EDGE}
        strokeWidth={g.r * 0.016}
      />
    </g>
  );
}

/**
 * The dial's face, under the scale: mauve-grey inside the red band, darker round the digital readout, a near-black
 * zone for the ticks with a grey sheen along the outline. It fades out towards the map.
 */
function Face({ g }: { g: DigitalGauge }) {
  const ids = { fade: useId(), mask: useId(), sheen: useId(), blur: useId(), clip: useId(), hole: useId() };
  const tickZone = pathOf(bandPoints(g, DIAL, 0, DIAL.length, 0, RED_FROM, [0, smoothingFor(RED_FROM)]), true);
  const hole = place(g, { x: 0.3, y: 0 });
  const box = { x: g.cx - 1.5 * g.r, y: g.cy - 1.2 * g.r, width: 3 * g.r, height: 2.4 * g.r };

  return (
    <g>
      <defs>
        <OpenFade id={ids.fade} g={g} from={0.3} to={0.78} />
        <mask id={ids.mask} maskUnits="userSpaceOnUse" {...box}>
          <rect {...box} fill={urlOf(ids.fade)} />
        </mask>
        <filter id={ids.blur} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={g.r * 0.035} />
        </filter>
        <clipPath id={ids.clip}>
          <path d={tickZone} />
        </clipPath>
        <radialGradient id={ids.hole} gradientUnits="userSpaceOnUse" cx={hole.x} cy={hole.y} r={g.r * 0.8}>
          <stop offset="0%" stopColor="#111016" stopOpacity={1} />
          <stop offset="55%" stopColor="#111016" stopOpacity={0.85} />
          <stop offset="100%" stopColor="#111016" stopOpacity={0} />
        </radialGradient>
      </defs>
      <g mask={urlOf(ids.mask)}>
        <path d={pathOf(placedPoints(g, DIAL, 0, DIAL.length), true)} fill={FACE} />
        <ellipse cx={hole.x} cy={hole.y} rx={g.r * 0.8} ry={g.r * 0.8} fill={urlOf(ids.hole)} />
        <path d={tickZone} fill={TICK_ZONE} />
        <g clipPath={urlOf(ids.clip)}>
          <path
            d={pathOf(placedPoints(g, DIAL, 0, DIAL.length, 0.04))}
            fill="none"
            stroke="#5e4d4c"
            strokeWidth={g.r * 0.09}
            filter={urlOf(ids.blur)}
          />
        </g>
        <RedBand g={g} />
      </g>
    </g>
  );
}

type ScaleProps = {
  g: DigitalGauge;
  max: number;
  step: number;
  formatLabel: (value: number) => string;
  /** Unit printed under the zero. */
  caption: string;
  /** Colour parts of the scale (outline, ticks and numbers), e.g. the rev counter's red zone. Keep stable. */
  zones?: DialZone[];
};

/**
 * An open dial's face and scale: the face with its red band, a double outline running out towards the map, long
 * ticks leaning towards the map and the numbers at their ends, over the red. Memoised: it changes only with the scale.
 */
export const OpenScale = memo(function OpenScale({ g, max, step, formatLabel, caption, zones }: ScaleProps) {
  const fadeId = useId();
  const ticks = useMemo(() => buildTicks(0, max, step).filter((t) => t.major), [max, step]);
  const colorOf = (value: number) => zones?.find((z) => value >= z.from && value <= z.to)?.color ?? INK;
  const lengthOf = (value: number) => scaleLength(fractionOf(value, 0, max));
  const side = g.open === "right" ? 1 : -1;
  const labelSize = g.r * (String(max).length > 2 ? 0.13 : 0.16);

  const labels = ticks.map(({ value }) => {
    const { start, direction } = tickAt(g, lengthOf(value));
    const end = { x: start.x + direction.x * g.r * TICK_LENGTH, y: start.y + direction.y * g.r * TICK_LENGTH };
    const text = formatLabel(value);
    // The number's box touches the tick's end, wherever the tick points.
    const halfWidth = text.length * 0.29 * labelSize;
    const halfHeight = 0.36 * labelSize;
    const gap = g.r * 0.03;
    const at = {
      x: end.x + direction.x * (gap + halfWidth),
      y: end.y + direction.y * (gap + halfHeight),
    };
    return { value, start, end, at, text };
  });
  const zero = labels[0]?.at;

  return (
    <g>
      <defs>
        <OpenFade id={fadeId} g={g} from={0.6} to={0.82} color={INK} />
      </defs>
      <Face g={g} />
      <path d={pathOf(placedPoints(g, DIAL, 0, DIAL.length))} fill="none" stroke={urlOf(fadeId)} strokeWidth={g.r * 0.014} />
      <path
        d={pathOf(placedPoints(g, DIAL, 0, DIAL.length, OUTER_STRAND))}
        fill="none"
        stroke={urlOf(fadeId)}
        strokeWidth={g.r * 0.011}
      />
      {zones?.map((z) => (
        <path
          key={z.from}
          d={pathOf(placedPoints(g, DIAL, lengthOf(z.from), lengthOf(z.to)))}
          fill="none"
          stroke={z.color}
          strokeWidth={g.r * 0.022}
        />
      ))}
      {labels.map(({ value, start, end, at, text }) => (
        <g key={value}>
          <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke={colorOf(value)} strokeWidth={g.r * 0.012} />
          <text
            x={at.x}
            y={at.y}
            fill={colorOf(value)}
            fontSize={labelSize}
            fontWeight={500}
            textAnchor="middle"
            dominantBaseline="central"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {text}
          </text>
        </g>
      ))}
      {zero && (
        <text
          x={zero.x + side * g.r * 0.1}
          y={zero.y + g.r * 0.17}
          fill={CAPTION}
          fontSize={g.r * 0.065}
          fontWeight={500}
          textAnchor="middle"
          dominantBaseline="central"
        >
          {caption}
        </text>
      )}
    </g>
  );
});

/** The needle's length from the outline inwards, along its lean (in `r`); its glow reaches as deep. */
const NEEDLE_LENGTH = 0.28;
/** How far behind the needle its red glow trails (in `r`, along the outline), and in how many steps it fades. */
const TRAIL = 0.7;
const TRAIL_STEPS = 7;

/**
 * The needle at a 0..1 position on the scale: a short white bar from the outline inwards, leaning like the ticks,
 * with a red halo, trailing a red glow back down the tick zone, cut along the same lean so its leading edge follows
 * the needle. Re-renders with every reading, so keep it small.
 */
export function OpenNeedle({ g, fraction }: { g: DigitalGauge; fraction: number }) {
  const ids = { blur: useId() };
  const s = scaleLength(Math.min(1, Math.max(0, fraction)));
  const trail = Math.min(TRAIL, s - SCALE_START);
  const { start, direction } = tickAt(g, s);
  const inner = { x: start.x + direction.x * g.r * NEEDLE_LENGTH, y: start.y + direction.y * g.r * NEEDLE_LENGTH };
  const outer = { x: start.x + direction.x * g.r * 0.01, y: start.y + direction.y * g.r * 0.01 };

  return (
    <g>
      <defs>
        <filter id={ids.blur} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={g.r * 0.022} />
        </filter>
      </defs>
      {trail > 0.01 && (
        <g filter={urlOf(ids.blur)}>
          {Array.from({ length: TRAIL_STEPS }, (_, i) => (
            <path
              key={i}
              d={pathOf(
                leaningBandPoints(g, s - (trail * (i + 1)) / TRAIL_STEPS, s - (trail * i) / TRAIL_STEPS, 0.01, NEEDLE_LENGTH),
                true,
              )}
              fill={RED}
              fillOpacity={0.85 * (1 - i / TRAIL_STEPS)}
            />
          ))}
        </g>
      )}
      <line
        x1={outer.x}
        y1={outer.y}
        x2={inner.x}
        y2={inner.y}
        stroke={RED}
        strokeWidth={g.r * 0.07}
        strokeLinecap="round"
        filter={urlOf(ids.blur)}
      />
      <line x1={outer.x} y1={outer.y} x2={inner.x} y2={inner.y} stroke="#ffffff" strokeWidth={g.r * 0.02} strokeLinecap="round" />
    </g>
  );
}
