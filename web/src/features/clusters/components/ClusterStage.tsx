import { createContext, useContext, type CSSProperties, type ReactNode } from "react";

import { su, type StageRect } from "@/features/clusters/lib/stage";
import { cn } from "@/lib/utils";

const StageContext = createContext<{ width: number; height: number }>({ width: 100, height: 100 });

type StageProps = {
  /** Design size, in design units (the stage keeps this aspect ratio). */
  width: number;
  height: number;
  className?: string;
  children: ReactNode;
};

/**
 * A fixed-aspect drawing area that fills its parent as far as it can (like `object-fit: contain`) and stays centred.
 * Clusters are drawn once in design units (e.g. 1900 × 780) and the stage scales everything to the screen: SVG
 * through `StageSvg`'s viewBox, HTML through `StageBox` and `su()` (the `--stage-u` length). Children are layered
 * in order, so later ones draw on top.
 */
export function ClusterStage({ width, height, className, children }: StageProps) {
  return (
    <div className={cn("flex size-full items-center justify-center overflow-hidden [container-type:size]", className)}>
      <div
        className="relative shrink-0"
        style={
          {
            // `--stage-u` is registered as a <length> (index.css), so it is computed here, against this stage's
            // container, and inherited as pixels.
            "--stage-u": `min(100cqw / ${width}, 100cqh / ${height})`,
            width: su(width),
            height: su(height),
          } as CSSProperties
        }
      >
        <StageContext.Provider value={{ width, height }}>{children}</StageContext.Provider>
      </div>
    </div>
  );
}

/** Full-stage SVG layer whose viewBox is the stage's design size. Not interactive. */
export function StageSvg({ className, children }: { className?: string; children: ReactNode }) {
  const { width, height } = useContext(StageContext);
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={cn("pointer-events-none absolute inset-0 size-full overflow-visible select-none", className)}
      aria-hidden
    >
      {children}
    </svg>
  );
}

/** An HTML box placed in design units. Size its contents with `su()` so they scale with the stage. */
export function StageBox({
  rect,
  className,
  style,
  children,
}: {
  rect: StageRect;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn("absolute", className)}
      style={{ left: su(rect.x), top: su(rect.y), width: su(rect.width), height: su(rect.height), ...style }}
    >
      {children}
    </div>
  );
}
