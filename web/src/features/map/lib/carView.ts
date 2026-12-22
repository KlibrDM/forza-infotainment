import type { ImagePoint } from "@/lib/map/calibration";

/** Car sits this far down the viewport (0 = top, 1 = bottom), leaving more road visible ahead. */
export const CAR_ANCHOR_Y = 0.72;
export const TILT_DEG = 45;
/** Perspective distance as a multiple of the viewport height. */
export const PERSPECTIVE_PER_HEIGHT = 1.25;
/**
 * Side of the square map box, as a multiple of the viewport height. Under a 45° tilt the top of the screen sees
 * roughly 2P (= 2.5 × height) of map ahead of the car, and the box is rotated around the car, so it must reach
 * that far in every direction. 6.5 leaves a margin. A smaller box shows up as a hard square edge inside the map.
 */
export const BOX_PER_HEIGHT = 6.5;

/** What the car view shows: needed to find where a map point lands on screen. */
export type CarView = {
  /** The map's centre (the car), in image pixels: it sits at the anchor point. */
  center: ImagePoint;
  /** Screen pixels per image pixel (2^zoom). */
  scale: number;
  /** The map is turned by -headingDeg (CSS degrees, clockwise). */
  headingDeg: number;
  /** Size of the view's frame, in screen pixels. */
  width: number;
  height: number;
};

/** Points closer to the camera plane than this share of the perspective distance are treated as off screen. */
const MIN_DEPTH_SHARE = 0.05;

/**
 * Where an image point shows on screen in the car view, in pixels from the frame's top-left: the same maths as
 * `CarCentricFrame`'s CSS (the map box turned by -heading around the car, tilted back by `TILT_DEG` and seen in
 * perspective from the anchor point). Null when the point is behind the camera.
 */
export function projectToCarView(point: ImagePoint, view: CarView): ImagePoint | null {
  const heading = (view.headingDeg * Math.PI) / 180;
  const tilt = (TILT_DEG * Math.PI) / 180;
  const dx = (point.x - view.center.x) * view.scale;
  const dy = (point.y - view.center.y) * view.scale;
  // rotate(-heading)
  const x1 = dx * Math.cos(heading) + dy * Math.sin(heading);
  const y1 = -dx * Math.sin(heading) + dy * Math.cos(heading);
  // rotateX(tilt): below the car comes towards the viewer, ahead goes away.
  const y2 = y1 * Math.cos(tilt);
  const z = y1 * Math.sin(tilt);
  const perspective = PERSPECTIVE_PER_HEIGHT * view.height;
  const depth = perspective - z;
  if (depth < perspective * MIN_DEPTH_SHARE) return null;
  const k = perspective / depth;
  return { x: view.width / 2 + x1 * k, y: view.height * CAR_ANCHOR_Y + y2 * k };
}
