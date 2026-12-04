import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { TableSort } from "@/features/carStats/lib/tableQuery";
import { PiBadge } from "@/features/dragy/components/PiBadge";
import { formatSeconds, formatSpeedMps, targetLabel } from "@/features/dragy/lib/format";
import { formatDate, speedLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { SpeedUnit } from "@/stores/settingsStore";
import type { DrivenCar } from "@/stores/telemetryStore";
import type { StatsSortKey, StatsTableRow } from "@/types/cars";

type Column = { key: StatsSortKey; label: string; align: "left" | "right" };

/**
 * One page of records: every column sorts (tap to sort, tap again to flip). The row of the car being driven at its
 * current rating is highlighted. Scrolls sideways when the screen is narrow (split view).
 */
export function StatsTable({
  rows,
  sort,
  onSort,
  unit,
  current,
  dimmed,
}: {
  rows: StatsTableRow[];
  sort: TableSort;
  onSort: (key: StatsSortKey) => void;
  unit: SpeedUnit;
  current: DrivenCar | null;
  /** The next page is loading: the rows shown are the previous ones. */
  dimmed: boolean;
}) {
  const speed = speedLabel(unit);
  const columns: Column[] = [
    { key: "name", label: "Car", align: "left" },
    { key: "rating", label: "Rating", align: "left" },
    { key: "zeroSixtyTime", label: targetLabel("zeroSixty", unit), align: "right" },
    { key: "zeroHundredTime", label: targetLabel("zeroHundred", unit), align: "right" },
    { key: "quarterMileTime", label: "¼ mile", align: "right" },
    { key: "quarterMileSpeedMps", label: "¼ mile speed", align: "right" },
    { key: "topSpeedMps", label: "Top speed", align: "right" },
    { key: "updatedAt", label: "Updated", align: "right" },
  ];

  return (
    <Table className={cn("min-w-[46rem] tabular-nums transition-opacity", dimmed && "opacity-60")}>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          {columns.map((column) => {
            const active = sort.key === column.key;
            const Icon = !active ? ArrowUpDown : sort.order === "asc" ? ArrowUp : ArrowDown;
            return (
              <TableHead
                key={column.key}
                className="h-auto px-0"
                aria-sort={active ? (sort.order === "asc" ? "ascending" : "descending") : "none"}
              >
                <button
                  type="button"
                  onClick={() => onSort(column.key)}
                  className={cn(
                    "flex h-11 w-full items-center gap-1 rounded-md px-2 text-[11px] font-medium uppercase",
                    "outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50",
                    column.align === "right" && "justify-end",
                    active ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {column.label}
                  <Icon className={cn("size-3 shrink-0", !active && "opacity-40")} />
                </button>
              </TableHead>
            );
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => {
          const isCurrent = current !== null && row.ordinal === current.ordinal && row.rating === current.rating;
          return (
            <TableRow
              key={`${row.ordinal}:${row.rating}`}
              className={cn("border-border/60", isCurrent && "bg-success/10 hover:bg-success/15")}
              aria-current={isCurrent || undefined}
            >
              <TableCell className="min-w-36 px-2 font-medium whitespace-normal">
                <span className="line-clamp-2">{row.name ?? `Car #${row.ordinal}`}</span>
              </TableCell>
              <TableCell className="px-2">
                <PiBadge rating={row.rating} />
              </TableCell>
              <TableCell className="px-2 text-right">{cell(formatSeconds(row.zeroSixtyTime), "s")}</TableCell>
              <TableCell className="px-2 text-right">{cell(formatSeconds(row.zeroHundredTime), "s")}</TableCell>
              <TableCell className="px-2 text-right">{cell(formatSeconds(row.quarterMileTime), "s")}</TableCell>
              <TableCell className="px-2 text-right">{cell(formatSpeedMps(row.quarterMileSpeedMps, unit), speed)}</TableCell>
              <TableCell className="px-2 text-right">{cell(formatSpeedMps(row.topSpeedMps, unit), speed)}</TableCell>
              <TableCell className="px-2 text-right text-muted-foreground">{formatDate(row.updatedAt)}</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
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
