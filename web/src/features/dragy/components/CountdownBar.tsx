import { useLayoutEffect, useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * A countdown from `start` (local clock in seconds, `performance.now() / 1000`) to `start + duration`. With a
 * `delay`, the label and bar stay hidden for that long, then the bar fills over the rest of the duration: a countdown
 * that keeps restarting (a top speed that is still rising) never shows. Runs as CSS animations, so it stays smooth
 * without re-rendering; one mounted late starts part-way.
 */
export function CountdownBar({
  start,
  duration,
  delay = 0,
  label,
  className,
  barClassName,
}: {
  start: number;
  duration: number;
  delay?: number;
  label?: ReactNode;
  className?: string;
  barClassName?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    // Positive: still waiting; negative: already part-way.
    const offset = `${(delay - (performance.now() / 1000 - start)).toFixed(3)}s`;
    if (wrapRef.current) wrapRef.current.style.animationDelay = offset;
    if (barRef.current) barRef.current.style.animationDelay = offset;
  }, [start, duration, delay]);

  const key = `${start}:${duration}:${delay}`;
  return (
    <div
      key={key}
      ref={wrapRef}
      className={cn("space-y-1", className)}
      style={{ animation: "countdown-reveal 120ms ease-out both" }}
    >
      {label}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
        <div
          ref={barRef}
          className={cn("h-full origin-left rounded-full", barClassName)}
          style={{
            animation: `countdown-fill ${duration - delay}s linear both`,
          }}
        />
      </div>
    </div>
  );
}
