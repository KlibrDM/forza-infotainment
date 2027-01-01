import { useShallow } from "zustand/react/shallow";

import { formatFixed } from "@/features/stats/lib/units";
import { G_RINGS, MAX_RING_G, clampToRings, gBySide, gPoint } from "@/features/vehicle/lib/gForce";
import { cn } from "@/lib/utils";
import { useTelemetryStore } from "@/stores/telemetryStore";

/** Radius of the outer circle in SVG units. */
const RADIUS = 100;
const UNITS_PER_G = RADIUS / MAX_RING_G;

/** The circles' outlines, inner to outer: brighter gray toward the middle, and a clear outer edge. */
const RING_STROKES = ["stroke-foreground/45", "stroke-foreground/30", "stroke-foreground/20", "stroke-foreground/35"];

/** Ring labels sit on the upper-right diagonal, clear of the axes and the numbers around the meter. */
const DIAGONAL = Math.SQRT1_2;
/** Left and top margin of the ring labels (moves them right and down), so they don't touch their circle. */
const LABEL_MARGIN = { left: 3, top: 6 };

const SIDES = [
  { side: "top", x: 0, y: -RADIUS - 9, anchor: "middle" },
  { side: "right", x: RADIUS + 7, y: 6, anchor: "start" },
  { side: "bottom", x: 0, y: RADIUS + 21, anchor: "middle" },
  { side: "left", x: -RADIUS - 7, y: 6, anchor: "end" },
] as const;

/**
 * G-force meter: a dot that moves the way the driver is pushed (braking up, accelerating down, to the outside of a
 * turn) over circles at 0.5, 1, 1.5 and 2 g, with the force toward each side as a number. Above 2 g the dot stays on
 * the outer circle and the numbers keep counting. The dot is moved with plain SVG attributes, without a transition,
 * for the same reason as the wheels in `CarDiagram`.
 */
export function GForceMeter() {
  const point = useTelemetryStore(useShallow((s) => gPoint(s.packet?.accelerationX, s.packet?.accelerationZ)));
  const sides = point && gBySide(point);
  const dot = clampToRings(point ?? { x: 0, y: 0 });
  const cx = dot.x * UNITS_PER_G;
  const cy = dot.y * UNITS_PER_G;

  return (
    <svg
      viewBox="-146 -124 292 248"
      className="mb-8 block h-[calc(100%-2rem)] w-full tabular-nums"
      role="img"
      aria-label="G-force meter"
    >
      {/* The faint fills add up, so the meter gets lighter toward the middle. */}
      {G_RINGS.map((g, i) => (
        <circle
          key={g}
          r={g * UNITS_PER_G}
          className={cn("fill-foreground/[0.035]", RING_STROKES[i])}
          strokeWidth="1.25"
        />
      ))}
      <path d={`M${-RADIUS} 0H${RADIUS}M0 ${-RADIUS}V${RADIUS}`} className="stroke-foreground/10" strokeWidth="1" />
      {G_RINGS.map((g) => (
        <text
          key={g}
          x={(g * UNITS_PER_G - 7) * DIAGONAL + LABEL_MARGIN.left}
          y={-(g * UNITS_PER_G - 7) * DIAGONAL + 3 + LABEL_MARGIN.top}
          textAnchor="middle"
          className="fill-muted-foreground text-[9px]"
        >
          {g.toFixed(1)}
        </text>
      ))}

      <g opacity={point ? 1 : 0.35}>
        <line x2={cx} y2={cy} className="stroke-primary/50" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="12" className="fill-primary/25" />
        <circle cx={cx} cy={cy} r="6.5" className="fill-primary stroke-white" strokeWidth="1.5" />
      </g>

      {SIDES.map(({ side, x, y, anchor }) => (
        <text key={side} x={x} y={y} textAnchor={anchor} className="fill-muted-foreground text-[17px] font-semibold">
          {formatFixed(sides?.[side], 2)}
        </text>
      ))}
    </svg>
  );
}
