import { useCallback, useState } from "react";

export type ElementSize = { width: number; height: number };

/**
 * Tracks an element's content size. Attach the returned callback ref: it measures once on attach, then a
 * ResizeObserver keeps it current. Both are 0 until the element is attached.
 */
export function useElementSize<T extends HTMLElement>(): [(node: T | null) => (() => void) | undefined, ElementSize] {
  const [size, setSize] = useState<ElementSize>({ width: 0, height: 0 });
  const ref = useCallback((node: T | null) => {
    if (!node) return undefined;
    const update = (width: number, height: number) =>
      setSize((s) => (s.width === width && s.height === height ? s : { width, height }));
    // Measure right away so the first paint doesn't wait for the observer's first callback.
    const rect = node.getBoundingClientRect();
    update(rect.width, rect.height);
    const observer = new ResizeObserver(([entry]) => update(entry.contentRect.width, entry.contentRect.height));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}
