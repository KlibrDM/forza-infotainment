/**
 * Car stats table state: sorting and the car filter (pure, no React). The host filters, sorts and pages; this only
 * decides what to ask for.
 */
import type { CarClass, SortOrder, StatsSortKey } from "@/types/cars";

export type TableSort = { key: StatsSortKey; order: SortOrder };

/** Highest rating first, as the table opens. */
export const DEFAULT_SORT: TableSort = { key: "rating", order: "desc" };
export const PAGE_SIZE = 10;

/**
 * The order a column starts in when it is picked: best first for records (shortest time, highest speed), A to Z for
 * names, newest first for dates, highest first for ratings.
 */
export function firstOrder(key: StatsSortKey): SortOrder {
  switch (key) {
    case "name":
    case "zeroSixtyTime":
    case "zeroHundredTime":
    case "quarterMileTime":
      return "asc";
    case "rating":
    case "topSpeedMps":
    case "quarterMileSpeedMps":
    case "updatedAt":
      return "desc";
  }
}

/** Tapping a column: the sorted column flips its order, another column starts in its `firstOrder`. */
export function nextSort(current: TableSort, key: StatsSortKey): TableSort {
  if (current.key === key) return { key, order: current.order === "asc" ? "desc" : "asc" };
  return { key, order: firstOrder(key) };
}

/** Value of the car filter select: every car, the car being driven, or one car by ordinal. */
export type CarFilter = "all" | "current" | `car:${number}`;

export const carFilterValue = (ordinal: number): CarFilter => `car:${ordinal}`;

/**
 * The ordinal to filter by, `undefined` for every car, or `null` when "Current car" is picked but no car was seen
 * driving yet (nothing to show).
 */
export function carFilterOrdinal(filter: CarFilter, currentOrdinal: number | undefined): number | undefined | null {
  if (filter === "all") return undefined;
  if (filter === "current") return currentOrdinal !== undefined && currentOrdinal > 0 ? currentOrdinal : null;
  const ordinal = Number(filter.slice(4));
  return Number.isInteger(ordinal) && ordinal > 0 ? ordinal : undefined;
}

/** Classes with `cls` switched on or off, kept in class order (so the query key does not depend on tap order). */
export function toggleClass(classes: CarClass[], cls: CarClass, on: boolean, order: readonly CarClass[]): CarClass[] {
  const set = new Set(classes);
  if (on) set.add(cls);
  else set.delete(cls);
  return order.filter((c) => set.has(c));
}

/** "11-20 of 43" for a page, or "0 results". */
export function pageRange(page: number, pageSize: number, total: number): string {
  if (total <= 0) return "0 results";
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  return `${first}-${last} of ${total}`;
}

export const pageCount = (total: number, pageSize: number) => Math.max(1, Math.ceil(total / pageSize));
