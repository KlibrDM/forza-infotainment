import { lazy, type ComponentType, type LazyExoticComponent } from "react";

export type ClusterDefinition = {
  /** URL id (`/cluster/<id>`): lowercase words joined by hyphens. Never change it once shipped, it may be bookmarked. */
  id: string;
  name: string;
  /** One sentence for the picker. */
  description: string;
  /**
   * Screenshot for the picker, served from `web/public` (e.g. "/clusters/analog-digital.png", 2:1). A placeholder
   * shows while it is unset.
   */
  preview?: string;
  /** Fills the whole cluster page (the toolbar floats over its top-right corner). Code-split: loaded when it opens. */
  component: LazyExoticComponent<ComponentType>;
};

/** Every instrument cluster, in picker order. */
export const CLUSTERS: ClusterDefinition[] = [
  {
    id: "analog-digital",
    name: "Analog & digital navigation",
    description: "Analog gauges with a digital screen for the live map, with coolant and fuel gauges.",
    preview: "/clusters/analog-digital.png",
    component: lazy(() =>
      import("@/features/clusters/designs/analogDigital/AnalogDigitalCluster").then((m) => ({ default: m.AnalogDigitalCluster })),
    ),
  },
  {
    id: "chrome-ring-gauges",
    name: "Chrome ring gauges",
    description: "Chrome-ringed rev counter and speedometer with oil pressure, fuel and coolant dials.",
    preview: "/clusters/chrome-ring-gauges.png",
    component: lazy(() =>
      import("@/features/clusters/designs/chromeRingGauges/ChromeRingGaugesCluster").then((m) => ({ default: m.ChromeRingGaugesCluster })),
    ),
  },
  {
    id: "ultra-modern-digital",
    name: "Ultra-modern digital",
    description: "Digital glowing open dials with short needles either side of a fading live map.",
    preview: "/clusters/ultra-modern-digital.png",
    component: lazy(() =>
      import("@/features/clusters/designs/ultraModernDigital/UltraModernDigitalCluster").then((m) => ({ default: m.UltraModernDigitalCluster })),
    ),
  },
  {
    id: "retro",
    name: "Retro",
    description: "Retro white-on-black speedometer and rev counter with coolant and fuel in the corners.",
    preview: "/clusters/retro.png",
    component: lazy(() =>
      import("@/features/clusters/designs/retro/RetroCluster").then((m) => ({ default: m.RetroCluster })),
    ),
  },
];

export const findCluster = (id: string | undefined) => CLUSTERS.find((c) => c.id === id);
