/**
 * Stage units: inside a `ClusterStage`, `--stage-u` is the size of one design unit in pixels, so anything sized in
 * design units scales with the stage (see `ClusterStage`). Use these for HTML inside the stage; SVG drawn with
 * `StageSvg` uses design units directly.
 */

/** CSS length of `n` design units, e.g. `fontSize: su(32)`. */
export const su = (n: number) => `calc(var(--stage-u) * ${n})`;

/** A rectangle in design units. */
export type StageRect = { x: number; y: number; width: number; height: number };
