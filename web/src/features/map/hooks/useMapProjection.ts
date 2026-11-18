import { useMemo } from "react";

import {
  applyTransform,
  computeCalibration,
  headingToImageDegrees,
  type CalibrationResult,
  type ImagePoint,
  type WorldPoint,
} from "@/lib/map/calibration";
import { selectActiveCalibration, useMapCalibrationStore } from "@/stores/mapCalibrationStore";

export type MapProjection = {
  result: CalibrationResult | null;
  /** World (metres) -> image pixels, or null when the map is not calibrated. */
  project: (world: WorldPoint) => ImagePoint | null;
  /** Forza yaw (radians) -> CSS rotation for the car arrow. */
  heading: (yaw: number) => number;
};

export function useMapProjection(): MapProjection {
  const calibration = useMapCalibrationStore(selectActiveCalibration);

  return useMemo(() => {
    const result = computeCalibration(calibration);
    return {
      result,
      project: (world) => (result ? applyTransform(result.transform, world) : null),
      heading: (yaw) => (result ? headingToImageDegrees(result.transform, yaw, calibration.headingOffsetDeg) : 0),
    };
  }, [calibration]);
}
