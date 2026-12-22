import { createContext, useContext } from "react";

/**
 * Given by `CarCentricFrame` to the map inside it. Things that must look the same in the car view as on the north-up
 * map (map markers, the GPS pin) are drawn flat over the tilted map, in `frame`, at the spot the map shows them
 * (`CarViewOverlay`), instead of inside the tilted map.
 */
export type CarViewHandle = {
  /** The car view is on. */
  active: boolean;
  /** The untilted frame around the map, for overlays; null before it mounts. */
  frame: HTMLElement | null;
  /** The angle the map is turned by right now (CSS degrees). */
  headingDeg: () => number;
  /** The frame's size (kept up to date without measuring every frame). */
  size: () => { width: number; height: number };
  /** Called after each change of the map's turn (every telemetry frame) and of the frame's size. */
  subscribe: (listener: () => void) => () => void;
};

export const CarViewContext = createContext<CarViewHandle | null>(null);

/** The surrounding car view frame, or null outside one (the expanded map). */
export const useCarView = () => useContext(CarViewContext);
