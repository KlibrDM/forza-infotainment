import { Info } from "lucide-react";

import { StatCard } from "@/features/carStats/components/StatCard";
import { PiBadge } from "@/features/dragy/components/PiBadge";
import { formatSeconds, formatSpeedMps, targetHint, targetLabel } from "@/features/dragy/lib/format";
import { statsForRating } from "@/features/dragy/lib/records";
import { useCarQuery } from "@/hooks/queries";
import { speedLabel } from "@/lib/format";
import type { SpeedUnit } from "@/stores/settingsStore";
import type { DrivenCar } from "@/stores/telemetryStore";

/**
 * The records of the car being driven (the last one seen, kept while paused) at its current rating (PI): its name
 * and class badge, a note that only the Dragy screen sets records, then one card per record.
 */
export function CurrentCarRecords({ car, unit }: { car: DrivenCar | null; unit: SpeedUnit }) {
  const ordinal = car?.ordinal ?? 0;
  const rating = car?.rating ?? 0;
  const { data } = useCarQuery(ordinal);
  const best = statsForRating(data?.stats, rating);
  const speed = speedLabel(unit);

  return (
    <section className="space-y-3" aria-label="Current car">
      <div className="flex min-w-0 items-center gap-3 rounded-2xl bg-muted/40 p-4">
        <PiBadge rating={rating} />
        <p className="min-w-0 flex-1 truncate font-semibold">
          {ordinal > 0 ? (data?.name ?? `Car #${ordinal}`) : "No car"}
        </p>
        <p className="hidden shrink-0 text-sm text-muted-foreground @xl:block">Current car</p>
      </div>
      <p className="flex items-start gap-2 px-1 text-xs text-muted-foreground">
        <Info className="mt-px size-3.5 shrink-0" />
        Records are only set while the Dragy screen is open.
      </p>

      <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-3 @5xl:grid-cols-5">
        <StatCard
          title={targetLabel("zeroSixty", unit)}
          hint={targetHint("zeroSixty", unit)}
          value={formatSeconds(best?.zeroSixtyTime)}
          unit="s"
        />
        <StatCard
          title={targetLabel("zeroHundred", unit)}
          hint={targetHint("zeroHundred", unit)}
          value={formatSeconds(best?.zeroHundredTime)}
          unit="s"
        />
        <StatCard
          title="Quarter mile"
          hint={targetHint("quarterMile", unit)}
          value={formatSeconds(best?.quarterMileTime)}
          unit="s"
        />
        <StatCard
          title="Quarter mile speed"
          value={formatSpeedMps(best?.quarterMileSpeedMps, unit)}
          unit={speed}
        />
        <StatCard
          title="Top speed"
          value={formatSpeedMps(best?.topSpeedMps, unit)}
          unit={speed}
        />
      </div>
    </section>
  );
}
