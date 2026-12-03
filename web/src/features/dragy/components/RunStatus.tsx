import { PiBadge } from "@/features/dragy/components/PiBadge";
import { RunState } from "@/features/dragy/components/RunState";
import { useCarQuery } from "@/hooks/queries";

/** The car the Dragy screen is about (class + PI badge and name), with the run state on the right when it fits. */
export function RunStatus({ ordinal, rating }: { ordinal: number; rating: number }) {
  const name = useCarQuery(ordinal).data?.name;

  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl bg-muted/40 p-4">
      <PiBadge rating={rating} />
      <p className="min-w-0 flex-1 truncate font-semibold">{ordinal > 0 ? (name ?? `Car #${ordinal}`) : "No car"}</p>
      <RunState />
    </div>
  );
}
