/** The views the driver can swipe between in the vehicle panel, in order. Components: `features/vehicle/views.ts`. */
export const VEHICLE_VIEW_IDS = ["car", "gForce"] as const;

export type VehicleViewId = (typeof VEHICLE_VIEW_IDS)[number];

/** The remembered view from stored data, or the first one when it's missing or no longer exists. */
export function restoreVehicleView(stored: unknown): VehicleViewId {
  const id = (stored as { vehicleView?: unknown } | null | undefined)?.vehicleView;
  return VEHICLE_VIEW_IDS.find((v) => v === id) ?? VEHICLE_VIEW_IDS[0];
}
