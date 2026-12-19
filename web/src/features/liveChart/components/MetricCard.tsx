import { useShallow } from "zustand/react/shallow";

import { METRICS, type MetricId } from "@/features/liveChart/lib/metrics";
import { cn } from "@/lib/utils";
import { selectUnits, useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

/**
 * A live value that toggles its line on the chart. The selector returns the formatted text, so the card re-renders
 * only when what it shows changes. The color stripe ties the card to its line (the text keeps the text colors).
 */
export function MetricCard({ id, selected, onToggle }: { id: MetricId; selected: boolean; onToggle: () => void }) {
  const metric = METRICS[id];
  const units = useSettingsStore(useShallow(selectUnits));
  const theme = useSettingsStore((s) => s.theme);
  const value = useTelemetryStore((s) => {
    const v = s.packet ? metric.read(s.packet, units) : null;
    return v === null ? "--" : metric.format(v, units);
  });
  const unit = metric.unit(units);
  const color = metric.color[theme];

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className={cn(
        "relative min-h-14 min-w-0 overflow-hidden rounded-xl py-2 pr-2 pl-4 text-left transition-colors outline-none @lg:pr-3",
        "focus-visible:ring-[3px] focus-visible:ring-ring/50",
        selected ? "bg-muted" : "bg-muted/30 text-muted-foreground",
      )}
    >
      <span
        aria-hidden
        className={cn("absolute inset-y-2 left-1.5 w-1 rounded-full", !selected && "opacity-30")}
        style={{ backgroundColor: color }}
      />
      <span className="block truncate text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {metric.label}
      </span>
      <span className="block truncate text-base font-semibold tabular-nums @lg:text-lg">
        {value}
        {unit && <span className="ml-1 text-xs font-normal text-muted-foreground">{unit}</span>}
      </span>
    </button>
  );
}
