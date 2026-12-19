import "uplot/dist/uPlot.min.css";

import { useEffect, useRef, useState } from "react";
import uPlot from "uplot";
import { useShallow } from "zustand/react/shallow";
import { shallow } from "zustand/shallow";

import { chartOptions } from "@/features/liveChart/lib/chartOptions";
import { METRIC_IDS, METRICS } from "@/features/liveChart/lib/metrics";
import { SampleWindow } from "@/features/liveChart/lib/sampleWindow";
import { SampleGate } from "@/features/liveChart/lib/sampling";
import { cn } from "@/lib/utils";
import { useLiveChartStore } from "@/stores/liveChartStore";
import { selectUnits, useSettingsStore } from "@/stores/settingsStore";
import { selectHasPacket, useTelemetryStore } from "@/stores/telemetryStore";

/**
 * The chart itself. Samples every metric (tracked or not, so a newly selected one already has its history) from the
 * telemetry store, at most at the chosen rate, and redraws the uPlot canvas right away: React never re-renders per
 * sample. Samples are taken only while driving (`isRaceOn`), so a pause freezes the chart instead of drawing zeros.
 * The history lives as long as this component: closing the screen drops it.
 */
export function LiveChart({ className }: { className?: string }) {
  const metrics = useLiveChartStore((s) => s.metrics);
  const timeFrame = useLiveChartStore((s) => s.timeFrame);
  const theme = useSettingsStore((s) => s.theme);
  const units = useSettingsStore(useShallow(selectUnits));
  const hasPacket = useTelemetryStore(selectHasPacket);
  const containerRef = useRef<HTMLDivElement>(null);
  const [samples] = useState(() => new SampleWindow(METRIC_IDS.length));
  const chartRef = useRef<{ chart: uPlot; data: uPlot.AlignedData } | null>(null);

  // Sampling: one subscription for the component's life.
  useEffect(() => {
    const values: (number | null)[] = METRIC_IDS.map(() => null);
    const gate = new SampleGate();
    let lastUnits = selectUnits(useSettingsStore.getState());

    return useTelemetryStore.subscribe((state, prev) => {
      const packet = state.packet;
      if (!packet || packet === prev.packet || !packet.isRaceOn) return;
      const now = performance.now();
      if (!gate.take(now, useLiveChartStore.getState().rate)) return;

      const units = selectUnits(useSettingsStore.getState());
      if (!shallow(units, lastUnits)) {
        samples.clear(); // the history is in the old units
        lastUnits = units;
      }
      METRIC_IDS.forEach((id, i) => (values[i] = METRICS[id].read(packet, units)));
      samples.push(now / 1000, values);

      const current = chartRef.current;
      if (current) current.chart.setData(current.data);
    });
  }, [samples]);

  // The uPlot instance: rebuilt when the tracked metrics, theme, units or time frame change (cheap; the samples are
  // kept).
  useEffect(() => {
    const el = containerRef.current;
    if (!el || metrics.length === 0) return;
    const data: uPlot.AlignedData = [samples.time, ...metrics.map((id) => samples.series[METRIC_IDS.indexOf(id)])];
    const size = () => ({ width: Math.floor(el.clientWidth), height: Math.floor(el.clientHeight) });
    const chart = new uPlot(chartOptions(metrics, theme, units, timeFrame, size(), () => samples.last), data, el);
    chartRef.current = { chart, data };

    const observer = new ResizeObserver(() => chart.setSize(size()));
    observer.observe(el);
    return () => {
      observer.disconnect();
      chartRef.current = null;
      chart.destroy();
    };
  }, [metrics, theme, units, timeFrame, samples]);

  const notice = metrics.length === 0 ? "Select a value above to track it." : !hasPacket ? "Waiting for telemetry…" : null;

  return (
    <div className={cn("relative overflow-hidden rounded-2xl bg-muted/30", className)}>
      <div ref={containerRef} className="absolute inset-2" />
      {notice && (
        <p className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">{notice}</p>
      )}
    </div>
  );
}
