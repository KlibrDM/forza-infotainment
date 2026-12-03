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

/** GET /api/cars/{ordinal}. `name` is null for ordinals the car list does not know yet. */
export type CarInfo = {
  ordinal: number;
  name: string | null;
  year: number | null;
  known: boolean;
  /** One entry per rating with saved records, lowest rating first. Empty when nothing was saved yet. */
  stats: CarStats[];
};
