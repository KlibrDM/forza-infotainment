import { cn } from "@/lib/utils";

/** One record of the current car: big value with its unit, or a muted "--" when there is none. */
export function StatCard({
  title,
  hint,
  value,
  unit,
}: {
  title: string;
  /** Faded extra after the title (e.g. "0 - 60 mph" next to "0 - 97 km/h"). */
  hint?: string;
  /** Formatted value, or "--". */
  value: string;
  unit: string;
}) {
  const empty = value === "--";
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-1 rounded-2xl bg-muted/40 p-4">
      <h3 className="truncate text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        {title}
        {hint && <span className="ml-1.5 font-medium opacity-60">· {hint}</span>}
      </h3>
      <p className={cn("truncate text-3xl font-semibold tabular-nums", empty && "text-muted-foreground")}>
        {value}
        {!empty && <span className="ml-1 text-sm font-normal text-muted-foreground">{unit}</span>}
      </p>
    </section>
  );
}
