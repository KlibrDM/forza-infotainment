import uPlot from "uplot";

import { AXIS_DIVISIONS, axisRange, formatAxisValue } from "@/features/liveChart/lib/axisRange";
import { METRICS, type MetricId } from "@/features/liveChart/lib/metrics";
import type { TimeFrame } from "@/features/liveChart/lib/sampleWindow";
import type { SpeedUnit, Theme } from "@/stores/settingsStore";

/** Recessive axes and grid: the lines carry the data. */
const INK = {
  dark: { text: "#9c9c9c", grid: "rgba(255, 255, 255, 0.08)" },
  light: { text: "#666666", grid: "rgba(0, 0, 0, 0.08)" },
} as const;

const FONT = "11px 'Geist Variable', sans-serif";
/** Cap title font, in canvas pixels (the draw hook works below uPlot's CSS-pixel options). */
const capFont = (pxRatio: number) => `${10 * pxRatio}px 'Geist Variable', sans-serif`;
/** Rough width of one label character at `FONT`, for sizing y axes to their labels without measuring text. */
const CHAR_W = 6.5;
const AXIS_GAP = 4;
/** Room above the plot for the axis caps (CSS px): the unit, then a short color bar right above the tick labels. */
const CAP_SPACE = 28;
const CAP_TEXT_BASELINE = 11;
const CAP_BAR_TOP = 15;
const CAP_BAR_HEIGHT = 3;

/** A y axis just wide enough for its longest label or its cap title, so many axes still leave room for the plot. */
const yAxisSize =
  (title: string): uPlot.Axis.Size =>
  (_u, values) => {
    const longest = values?.reduce((n, v) => Math.max(n, String(v).length), title.length) ?? Math.max(3, title.length);
    return Math.ceil(longest * CHAR_W) + AXIS_GAP * 2;
  };

/** What the axis cap says: the unit, or the name for values without one (RPM, gear). */
const axisTitle = (id: MetricId, speedUnit: SpeedUnit) => METRICS[id].unit(speedUnit) || METRICS[id].label;

/** uPlot's computed axis box (CSS px). Not in its types, but stable across 1.6.x: `_pos` is the edge at the plot. */
type AxisLayout = { _pos: number; _size: number; _show: boolean; side: uPlot.Axis.Side };

/**
 * Draws a cap above each y axis: its title in the axis text color and, under it, a short horizontal bar in the line's
 * color. The color ties the axis to its line without a vertical stroke that could be read as data.
 */
function drawAxisCaps(u: uPlot, metrics: readonly MetricId[], theme: Theme, speedUnit: SpeedUnit) {
  const px = uPlot.pxRatio;
  const ctx = u.ctx;
  ctx.save();
  ctx.font = capFont(px);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  metrics.forEach((id, i) => {
    const axis = u.axes[i + 1] as unknown as AxisLayout;
    if (!axis._show) return;
    const left = axis.side === 3 ? axis._pos - axis._size : axis._pos;
    const x0 = (left + AXIS_GAP) * px;
    const width = (axis._size - AXIS_GAP * 2) * px;
    ctx.fillStyle = METRICS[id].text[theme];
    ctx.fillText(axisTitle(id, speedUnit), x0 + width / 2, CAP_TEXT_BASELINE * px);
    ctx.fillStyle = METRICS[id].color[theme];
    ctx.fillRect(x0, CAP_BAR_TOP * px, width, CAP_BAR_HEIGHT * px);
  });
  ctx.restore();
}

const evenSplits = (min: number, max: number, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => min + ((max - min) * i) / count);

/**
 * uPlot options for the Live chart: one series and one y axis per tracked metric (axes alternate left and right),
 * the x axis fixed to the `timeFrame` seconds before the newest sample (`lastTime`). Every y axis is split into
 * the same number of steps, so one set of grid lines serves them all. Each y axis has its labels in its line's hue
 * and a cap on top (unit and a bar in the line's color). No cursor, legend or points: the cards above the chart show the values, and skipping them
 * keeps each redraw cheap.
 */
export function chartOptions(
  metrics: readonly MetricId[],
  theme: Theme,
  speedUnit: SpeedUnit,
  timeFrame: TimeFrame,
  size: { width: number; height: number },
  lastTime: () => number | null,
): uPlot.Options {
  const ink = INK[theme];
  const stepped = uPlot.paths.stepped?.({ align: 1 });

  return {
    ...size,
    padding: [CAP_SPACE, null, null, null],
    legend: { show: false },
    cursor: { show: false, drag: { x: false, y: false } },
    scales: {
      x: {
        time: false,
        range: () => {
          const last = lastTime() ?? 0;
          return [last - timeFrame, last];
        },
      },
      ...Object.fromEntries(
        metrics.map((id) => {
          const { floor, minTop, stepped } = METRICS[id];
          const range: uPlot.Scale.Range = (_u, min, max) => {
            const r = axisRange(min, max, floor, minTop, stepped);
            return [r.min, r.max];
          };
          return [id, { range }];
        }),
      ),
    },
    axes: [
      {
        stroke: ink.text,
        font: FONT,
        size: 24,
        gap: AXIS_GAP,
        ticks: { show: false },
        grid: { stroke: ink.grid, width: 1 },
        splits: (_u, _axis, min, max) => evenSplits(min, max, 2),
        values: (_u, splits) => {
          const now = splits[splits.length - 1];
          return splits.map((v) => (v === now ? "now" : `-${Math.round(now - v)} s`));
        },
      },
      ...metrics.map(
        (id, i): uPlot.Axis => ({
          scale: id,
          side: i % 2 === 0 ? 3 : 1,
          // Labels in the line's hue (a shade readable as text), so each axis matches its line.
          stroke: METRICS[id].text[theme],
          font: FONT,
          size: yAxisSize(axisTitle(id, speedUnit)),
          gap: AXIS_GAP,
          ticks: { show: false },
          grid: { show: i === 0, stroke: ink.grid, width: 1 },
          splits: (_u, _axis, min, max) => evenSplits(min, max, AXIS_DIVISIONS),
          values: (_u, splits) => splits.map((v) => formatAxisValue(v, (splits[1] ?? v) - (splits[0] ?? 0))),
        }),
      ),
    ],
    series: [
      {},
      ...metrics.map(
        (id): uPlot.Series => ({
          scale: id,
          stroke: METRICS[id].color[theme],
          width: 2,
          points: { show: false },
          spanGaps: false,
          ...(METRICS[id].stepped && stepped ? { paths: stepped } : {}),
        }),
      ),
    ],
    hooks: { draw: [(u) => drawAxisCaps(u, metrics, theme, speedUnit)] },
  };
}
