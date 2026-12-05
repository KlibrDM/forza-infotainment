/** Car database wire format (forza_infotainment/storage/service.py). Keys are camelCase. */

/**
 * Per-car records, matching STAT_FIELDS in forza_infotainment/storage/stats.py. The web app decides what a record
 * is and sends it with `saveCarStats`; the host stores exactly what it receives. `null` = not recorded yet.
 * Times are in seconds, speeds in m/s.
 */
export type CarRecords = {
  topSpeedMps: number | null;
  /** 0-60 mph. */
  zeroSixtyTime: number | null;
  /** 0-100 mph. */
  zeroHundredTime: number | null;
  quarterMileTime: number | null;
  /** Speed at the end of the quarter mile. Always saved together with `quarterMileTime`. */
  quarterMileSpeedMps: number | null;
};

/** Records of one car at one rating. */
export type CarStats = CarRecords & {
  /** Performance index (PI) the records were set at. */
  rating: number;
  /** When the first record for this car and rating was saved (ISO 8601 UTC). */
  createdAt: string;
  /** When a record for this car and rating was last saved (ISO 8601 UTC). */
  updatedAt: string;
};

/**
 * Body of PUT /api/cars/{ordinal}/stats/{rating}: one or more records. Omitted keys keep their stored value, `null`
 * clears a record, unknown keys or out-of-range values are rejected (400). `quarterMileTime` and
 * `quarterMileSpeedMps` must be sent together.
 */
export type CarStatsUpdate = Partial<CarRecords>;

/**
 * What the game's "Toggle Convertible" key does in a car: open or close the roof, or switch track mode or drift mode
 * (the game uses the same key for all three). From the host's bundled list
 * (forza_infotainment/data/fh6_car_features.json).
 */
export type CarToggle = "convertible" | "track" | "drift";

/** GET /api/cars/{ordinal}. `name` is null for ordinals the car list does not know yet. */
export type CarInfo = {
  ordinal: number;
  name: string | null;
  year: number | null;
  known: boolean;
  /** null when the car has no convertible roof, track mode or drift mode (or the car isn't listed yet). */
  toggle: CarToggle | null;
  /** One entry per rating with saved records, lowest rating first. Empty when nothing was saved yet. */
  stats: CarStats[];
};

/** FH6 performance classes, lowest first (rating ranges in `classFromPi` and CLASS_PI_RANGES in stats.py). */
export const CAR_CLASSES = ["D", "C", "B", "A", "S1", "S2", "R", "X"] as const;
export type CarClass = (typeof CAR_CLASSES)[number];

/** Sortable columns of GET /api/stats/query (SORT_COLUMNS in forza_infotainment/storage/stats.py). */
export type StatsSortKey = "name" | "rating" | keyof CarRecords | "updatedAt";
export type SortOrder = "asc" | "desc";

/** Query of GET /api/stats/query. Records with no value sort last in both orders. */
export type StatsQueryParams = {
  /** Only these classes; empty = every class. */
  classes: CarClass[];
  /** Only this car; undefined = every car. */
  ordinal?: number;
  sort: StatsSortKey;
  order: SortOrder;
  /** 1-based. A page past the end returns the last page. */
  page: number;
  /** 1-100. */
  pageSize: number;
};

/** One row of the records table: a car at one rating. `name` is null for ordinals the car list doesn't know yet. */
export type StatsTableRow = CarStats & { ordinal: number; name: string | null };

/** GET /api/stats/query. `page` is the page returned (clamped to the last page). */
export type StatsPage = {
  rows: StatsTableRow[];
  /** Rows matching the filters, on every page. */
  total: number;
  page: number;
  pageSize: number;
};

/** GET /api/stats/cars: a car with saved records and how many ratings it has records at. */
export type StatsCar = { ordinal: number; name: string | null; ratings: number };
