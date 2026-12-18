import { Fuel, Thermometer } from "lucide-react";

import { CAPTION, COLD, INK, RED, type DigitalGauge } from "@/features/clusters/designs/ultraModernDigital/layout";
import { place, placedAt, placedPoints, SIDE } from "@/features/clusters/designs/ultraModernDigital/shape";
import { useCoolantTemp, useFuel } from "@/features/clusters/hooks/useClusterReadings";
import { fractionOf, polylinePath } from "@/features/clusters/lib/gauge";
import { FUEL_RESERVE } from "@/features/clusters/lib/scales";

/** The tube's width, and how far inside it (towards the dial) its marks' letters sit, in `r`. */
const TUBE = 0.06;
const LABEL = 0.15;
const COOLANT_MIN_C = 50;
const COOLANT_MAX_C = 130;
const COOLANT_HOT_C = 120;
/** Below this the coolant tube's lower end is blue (cold), as long as the fuel tube's red reserve. */
const COOLANT_COLD_C = COOLANT_MIN_C + (COOLANT_MAX_C - COOLANT_MIN_C) * FUEL_RESERVE;

type Mark = { value: number; text: string; color: string };
type Zone = { from: number; to: number; color: string };

/**
 * A curved tube round a dial's lower outer corner (`SIDE`): a white rim, dark inside, lit pale from its lower end up
 * to the reading, with coloured parts (reserve; cold and overheating), letters inside the curve and an icon by its outer
 * end.
 */
function SideTube({
  g,
  min,
  max,
  value,
  zones,
  marks,
  Icon,
}: {
  g: DigitalGauge;
  min: number;
  max: number;
  value: number;
  zones: Zone[];
  marks: Mark[];
  Icon: typeof Fuel;
}) {
  const lengthOf = (v: number) => fractionOf(v, min, max) * SIDE.length;
  const along = (from: number, to: number) => polylinePath(placedPoints(g, SIDE, lengthOf(from), lengthOf(to)));
  const whole = polylinePath(placedPoints(g, SIDE, 0, SIDE.length));
  const icon = place(g, { x: -1.5, y: 1.0 });
  const iconSize = g.r * 0.12;
  const lit = fractionOf(value, min, max) > 0;

  return (
    <g fill="none" strokeLinecap="round">
      <path d={whole} stroke="#e4e4e7" strokeWidth={g.r * (TUBE + 0.016)} />
      <path d={whole} stroke="#141318" strokeWidth={g.r * TUBE} />
      {lit && <path d={along(min, value)} stroke="#cfc8c8" strokeWidth={g.r * (TUBE - 0.018)} />}
      {zones.map((z) => (
        <path key={z.from} d={along(z.from, z.to)} stroke={z.color} strokeWidth={g.r * (TUBE - 0.018)} />
      ))}
      {marks.map((m) => {
        const s = lengthOf(m.value);
        const a = placedAt(g, SIDE, s, TUBE * 0.5);
        const b = placedAt(g, SIDE, s, TUBE * 0.5 + 0.05);
        const p = placedAt(g, SIDE, s, LABEL);
        return (
          <g key={m.value}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={m.color} strokeWidth={g.r * 0.012} strokeLinecap="butt" />
            <text
              x={p.x}
              y={p.y}
              fill={m.color}
              stroke="none"
              fontSize={g.r * 0.1}
              fontWeight={500}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {m.text}
            </text>
          </g>
        );
      })}
      <Icon x={icon.x - iconSize / 2} y={icon.y - iconSize / 2} width={iconSize} height={iconSize} color={CAPTION} strokeWidth={2} />
    </g>
  );
}

const FUEL_ZONES: Zone[] = [{ from: 0, to: FUEL_RESERVE, color: RED }];
const FUEL_MARKS: Mark[] = [
  { value: 0, text: "0", color: RED },
  { value: 0.5, text: "½", color: INK },
  { value: 1, text: "1", color: INK },
];

/** Fuel, round the speedometer's lower outer corner: empty at the end under the dial, full at the top. */
export function FuelArc({ g }: { g: DigitalGauge }) {
  const { level } = useFuel();
  return (
    <SideTube
      g={g}
      min={0}
      max={1}
      value={level}
      zones={FUEL_ZONES}
      marks={FUEL_MARKS}
      Icon={Fuel}
    />
  );
}

const COOLANT_ZONES: Zone[] = [
  { from: COOLANT_MIN_C, to: COOLANT_COLD_C, color: COLD },
  { from: COOLANT_HOT_C, to: COOLANT_MAX_C, color: RED },
];
const COOLANT_MARKS: Mark[] = [
  { value: COOLANT_MIN_C, text: "C", color: COLD },
  { value: COOLANT_MAX_C, text: "H", color: RED },
];

/**
 * Coolant, round the rev counter's lower outer corner; cold is blue, too hot red. Forza sends no coolant temperature
 * (a normal 90 °C).
 */
export function CoolantArc({ g }: { g: DigitalGauge }) {
  const { celsius } = useCoolantTemp();
  return (
    <SideTube
      g={g}
      min={COOLANT_MIN_C}
      max={COOLANT_MAX_C}
      value={celsius}
      zones={COOLANT_ZONES}
      marks={COOLANT_MARKS}
      Icon={Thermometer}
    />
  );
}
