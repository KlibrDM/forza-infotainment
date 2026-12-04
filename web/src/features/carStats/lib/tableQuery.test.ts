import { describe, expect, it } from "vitest";

import {
  DEFAULT_SORT,
  carFilterOrdinal,
  carFilterValue,
  firstOrder,
  nextSort,
  pageCount,
  pageRange,
  toggleClass,
} from "@/features/carStats/lib/tableQuery";
import { CAR_CLASSES } from "@/types/cars";

describe("sorting", () => {
  it("opens on the highest rating first", () => {
    expect(DEFAULT_SORT).toEqual({ key: "rating", order: "desc" });
  });

  it("starts records best first", () => {
    expect(firstOrder("zeroSixtyTime")).toBe("asc");
    expect(firstOrder("quarterMileTime")).toBe("asc");
    expect(firstOrder("topSpeedMps")).toBe("desc");
    expect(firstOrder("quarterMileSpeedMps")).toBe("desc");
    expect(firstOrder("name")).toBe("asc");
    expect(firstOrder("updatedAt")).toBe("desc");
  });

  it("flips the sorted column and starts another in its first order", () => {
    expect(nextSort(DEFAULT_SORT, "rating")).toEqual({ key: "rating", order: "asc" });
    expect(nextSort({ key: "rating", order: "asc" }, "rating")).toEqual({ key: "rating", order: "desc" });
    expect(nextSort(DEFAULT_SORT, "zeroSixtyTime")).toEqual({ key: "zeroSixtyTime", order: "asc" });
    expect(nextSort({ key: "zeroSixtyTime", order: "asc" }, "topSpeedMps")).toEqual({
      key: "topSpeedMps",
      order: "desc",
    });
  });
});

describe("car filter", () => {
  it("maps the select value to an ordinal", () => {
    expect(carFilterOrdinal("all", 2002)).toBeUndefined();
    expect(carFilterOrdinal("current", 2002)).toBe(2002);
    expect(carFilterOrdinal("current", undefined)).toBeNull();
    expect(carFilterOrdinal("current", 0)).toBeNull();
    expect(carFilterOrdinal(carFilterValue(3001), 2002)).toBe(3001);
    expect(carFilterOrdinal("car:abc" as never, 2002)).toBeUndefined();
  });
});

describe("class filter", () => {
  it("keeps classes in class order", () => {
    let classes = toggleClass([], "S1", true, CAR_CLASSES);
    classes = toggleClass(classes, "D", true, CAR_CLASSES);
    classes = toggleClass(classes, "S1", true, CAR_CLASSES);
    expect(classes).toEqual(["D", "S1"]);
    expect(toggleClass(classes, "D", false, CAR_CLASSES)).toEqual(["S1"]);
  });
});

describe("paging", () => {
  it("describes the rows on a page", () => {
    expect(pageRange(1, 10, 43)).toBe("1-10 of 43");
    expect(pageRange(5, 10, 43)).toBe("41-43 of 43");
    expect(pageRange(1, 10, 0)).toBe("0 results");
  });

  it("always has at least one page", () => {
    expect(pageCount(0, 10)).toBe(1);
    expect(pageCount(10, 10)).toBe(1);
    expect(pageCount(11, 10)).toBe(2);
  });
});
