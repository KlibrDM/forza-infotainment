import { PiBadge } from "@/features/dragy/components/PiBadge";
import { formatSeconds, formatSpeedMps, targetLabel } from "@/features/dragy/lib/format";
import { formatDate, speedLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { SpeedUnit } from "@/stores/settingsStore";
import type { CarStats } from "@/types/cars";

/**
 * The car's best results at every rating (PI) it has records for, highest PI first. The current rating is
 * highlighted. The table reaches 12 px into the section's padding on both sides and its outer cells pad by the same
 * amount, so the text lines up with the heading while the highlight extends past it.
 */
export function RatingRecordsTable({ rows, rating, unit }: { rows: CarStats[]; rating: number; unit: SpeedUnit }) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">No records for this car yet. Launch from a stop to start tracking.</p>
    );
  }
  const speed = speedLabel(unit);
  const sorted = [...rows].sort((a, b) => b.rating - a.rating);
  return (
    <div className="-mx-2 overflow-x-auto">
      <table className="w-full min-w-[34rem] text-sm tabular-nums">
        <thead>
          <tr className="text-left text-[11px] tracking-wide text-muted-foreground uppercase">
            <th className="py-2 pr-3 pl-3 font-medium">Rating</th>
            <th className="py-2 pr-3 text-right font-medium">{targetLabel("zeroSixty", unit)}</th>
            <th className="py-2 pr-3 text-right font-medium">{targetLabel("zeroHundred", unit)}</th>
            <th className="py-2 pr-3 text-right font-medium">¼ mile</th>
            <th className="py-2 pr-3 text-right font-medium">¼ mile speed</th>
            <th className="py-2 pr-3 text-right font-medium">Top speed</th>
            <th className="py-2 pr-3 text-right font-medium">Updated</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => {
            const current = row.rating === rating;
            return (
              <tr
                key={row.rating}
                className={cn("border-t border-border/60", current && "bg-success/10")}
                aria-current={current || undefined}
              >
                <td className="py-2 pr-3 pl-2">
                  <PiBadge rating={row.rating} />
                </td>
                <td className="py-2 pr-3 text-right">{cell(formatSeconds(row.zeroSixtyTime), "s")}</td>
                <td className="py-2 pr-3 text-right">{cell(formatSeconds(row.zeroHundredTime), "s")}</td>
                <td className="py-2 pr-3 text-right">{cell(formatSeconds(row.quarterMileTime), "s")}</td>
                <td className="py-2 pr-3 text-right">{cell(formatSpeedMps(row.quarterMileSpeedMps, unit), speed)}</td>
                <td className="py-2 pr-3 text-right">{cell(formatSpeedMps(row.topSpeedMps, unit), speed)}</td>
                <td className="py-2 pr-3 text-right text-muted-foreground">{formatDate(row.updatedAt)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const cell = (value: string, unit: string) =>
  value === "--" ? (
    <span className="text-muted-foreground">--</span>
  ) : (
    <>
      {value}
      <span className="ml-1 text-xs text-muted-foreground">{unit}</span>
    </>
  );
