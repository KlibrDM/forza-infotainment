import { LiveChart } from "@/features/liveChart/components/LiveChart";
import { MetricCard } from "@/features/liveChart/components/MetricCard";
import { OptionGroup } from "@/features/liveChart/components/OptionGroup";
import { METRIC_IDS } from "@/features/liveChart/lib/metrics";
import { TIME_FRAMES } from "@/features/liveChart/lib/sampleWindow";
import { CHART_RATES } from "@/features/liveChart/lib/sampling";
import { useLiveChartStore } from "@/stores/liveChartStore";

/**
 * The last 10, 20 or 30 seconds of the selected values on one chart, each on its own axis. Cards on top show the live
 * values and select what is tracked; the update rate can be lowered for slower devices. Works full width and in split
 * view (container queries).
 */
export function LiveChartScreen() {
  const metrics = useLiveChartStore((s) => s.metrics);
  const toggleMetric = useLiveChartStore((s) => s.toggleMetric);
  const rate = useLiveChartStore((s) => s.rate);
  const setRate = useLiveChartStore((s) => s.setRate);
  const timeFrame = useLiveChartStore((s) => s.timeFrame);
  const setTimeFrame = useLiveChartStore((s) => s.setTimeFrame);

  return (
    <div className="@container flex h-full min-h-[420px] flex-col gap-3">
      <div className="grid grid-cols-4 gap-2 @4xl:grid-cols-8">
        {METRIC_IDS.map((id) => (
          <MetricCard key={id} id={id} selected={metrics.includes(id)} onToggle={() => toggleMetric(id)} />
        ))}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <OptionGroup
          label="Time frame"
          options={TIME_FRAMES}
          value={timeFrame}
          onChange={setTimeFrame}
          format={(s) => `${s} s`}
        />
        <OptionGroup label="Updates per second" options={CHART_RATES} value={rate} onChange={setRate} />
      </div>

      <LiveChart className="min-h-0 flex-1" />
    </div>
  );
}
