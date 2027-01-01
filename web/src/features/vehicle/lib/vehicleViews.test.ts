import { describe, expect, it } from "vitest";

import { restoreVehicleView } from "@/features/vehicle/lib/vehicleViews";

describe("restoreVehicleView", () => {
  it("restores a known view", () => {
    expect(restoreVehicleView({ vehicleView: "gForce" })).toBe("gForce");
  });

  it("falls back to the car for missing, unknown or malformed data", () => {
    expect(restoreVehicleView({ splitView: true })).toBe("car");
    expect(restoreVehicleView({ vehicleView: "turbo" })).toBe("car");
    expect(restoreVehicleView(undefined)).toBe("car");
    expect(restoreVehicleView(null)).toBe("car");
    expect(restoreVehicleView("gForce")).toBe("car");
  });
});
