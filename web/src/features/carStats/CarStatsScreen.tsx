import { ListOrdered, Loader2 } from "lucide-react";
import { useState } from "react";

import { CurrentCarRecords } from "@/features/carStats/components/CurrentCarRecords";
import { StatsFilters } from "@/features/carStats/components/StatsFilters";
import { StatsTable } from "@/features/carStats/components/StatsTable";
import { TablePager } from "@/features/carStats/components/TablePager";
import {
  DEFAULT_SORT,
  PAGE_SIZE,
  carFilterOrdinal,
  nextSort,
  type CarFilter,
  type TableSort,
} from "@/features/carStats/lib/tableQuery";
import { useStatsPageQuery } from "@/hooks/queries";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";
import type { CarClass, StatsSortKey } from "@/types/cars";

/**
 * Saved records: the current car's records at its current rating (PI) on top, then every car's records in a table
 * the host filters (classes, car), sorts and pages. Works full width and in split view (container queries).
 */
export function CarStatsScreen() {
  const unit = useSettingsStore((s) => s.speedUnit);
  const current = useTelemetryStore((s) => s.lastCar);

  const [classes, setClasses] = useState<CarClass[]>([]);
  const [car, setCar] = useState<CarFilter>("all");
  const [sort, setSort] = useState<TableSort>(DEFAULT_SORT);
  const [page, setPage] = useState(1);

  const ordinal = carFilterOrdinal(car, current?.ordinal);
  const { data, isPending, isError, isPlaceholderData, isFetching } = useStatsPageQuery(
    { classes, ordinal: ordinal ?? undefined, sort: sort.key, order: sort.order, page, pageSize: PAGE_SIZE },
    ordinal !== null,
  );

  // Any change of filters or sorting starts again on the first page.
  const changeClasses = (next: CarClass[]) => {
    setClasses(next);
    setPage(1);
  };
  const changeCar = (next: CarFilter) => {
    setCar(next);
    setPage(1);
  };
  const changeSort = (key: StatsSortKey) => {
    setSort((s) => nextSort(s, key));
    setPage(1);
  };

  const filtered = classes.length > 0 || car !== "all";
  const body = (() => {
    if (ordinal === null) return <Message>Drive a car to see its records here.</Message>;
    if (isError && !data) {
      return <Message>Records are unavailable: the host app's car database could not be reached.</Message>;
    }
    if (isPending) {
      return (
        <div className="flex justify-center py-8">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      );
    }
    if (data.total === 0) {
      return (
        <Message>
          {filtered ? "No records match these filters." : "No records yet. Set some on the Dragy screen."}
        </Message>
      );
    }
    return (
      <>
        <div className="-mx-3">
          <StatsTable
            rows={data.rows}
            sort={sort}
            onSort={changeSort}
            unit={unit}
            current={current}
            dimmed={isPlaceholderData && isFetching}
          />
        </div>
        <TablePager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
      </>
    );
  })();

  return (
    <div className="@container space-y-3">
      <CurrentCarRecords car={current} unit={unit} />

      <section className="space-y-3 rounded-2xl bg-muted/40 p-4" aria-label="All records">
        <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          <ListOrdered className="size-4" />
          All records
        </h3>
        <StatsFilters classes={classes} onClassesChange={changeClasses} car={car} onCarChange={changeCar} />
        {body}
      </section>
    </div>
  );
}

function Message({ children }: { children: string }) {
  return <p className="py-4 text-sm text-muted-foreground">{children}</p>;
}
