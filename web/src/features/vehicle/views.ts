import type { ComponentType } from "react";

import { CarDiagram } from "@/features/vehicle/components/CarDiagram";
import { GForceMeter } from "@/features/vehicle/components/GForceMeter";
import type { VehicleViewId } from "@/features/vehicle/lib/vehicleViews";

/**
 * What each vehicle panel view shows. To add one: put its id in `VEHICLE_VIEW_IDS` (which sets the order) and its
 * component here. A view fills the height it's given and keeps its bottom 2rem free for the dots.
 */
export const VEHICLE_VIEWS: Record<VehicleViewId, { label: string; component: ComponentType }> = {
  car: { label: "Car", component: CarDiagram },
  gForce: { label: "G-force meter", component: GForceMeter },
};
