import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { DEFAULT_METRICS, METRIC_IDS, type MetricId } from "@/features/liveChart/lib/metrics";
import { TIME_FRAMES, type TimeFrame } from "@/features/liveChart/lib/sampleWindow";
import { CHART_RATES, type ChartRate } from "@/features/liveChart/lib/sampling";

type LiveChartState = {
  /** Values tracked on the chart, in card order. */
  metrics: MetricId[];
  /** Samples and redraws per second. Lower it on slow devices. */
  rate: ChartRate;
  /** Seconds shown on the chart. */
  timeFrame: TimeFrame;

  toggleMetric: (id: MetricId) => void;
  setRate: (rate: ChartRate) => void;
  setTimeFrame: (timeFrame: TimeFrame) => void;
};

/** Live chart preferences, persisted in localStorage. The samples themselves live only while the screen is open. */
export const useLiveChartStore = create<LiveChartState>()(
  persist(
    (set) => ({
      metrics: DEFAULT_METRICS,
      rate: 60,
      timeFrame: 10,

      toggleMetric: (id) =>
        set((s) => {
          const selected = s.metrics.includes(id) ? s.metrics.filter((m) => m !== id) : [...s.metrics, id];
          return { metrics: METRIC_IDS.filter((m) => selected.includes(m)) };
        }),
      setRate: (rate) => set({ rate }),
      setTimeFrame: (timeFrame) => set({ timeFrame }),
    }),
    {
      name: "fi.live-chart",
      // v2 added timeFrame (missing or invalid values fall back to the defaults above)
      version: 2,
      migrate: (persisted) => persisted as LiveChartState, // `merge` validates every field
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ metrics: s.metrics, rate: s.rate, timeFrame: s.timeFrame }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<LiveChartState>;
        const saved: unknown[] = Array.isArray(p.metrics) ? p.metrics : [];
        return {
          ...current,
          // Unknown ids (from a newer or older version) are dropped; card order is restored.
          ...(Array.isArray(p.metrics) ? { metrics: METRIC_IDS.filter((m) => saved.includes(m)) } : {}),
          ...(CHART_RATES.includes(p.rate as ChartRate) ? { rate: p.rate } : {}),
          ...(TIME_FRAMES.includes(p.timeFrame as TimeFrame) ? { timeFrame: p.timeFrame } : {}),
        };
      },
    },
  ),
);
