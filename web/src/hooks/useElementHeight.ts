import { useCallback, useState } from "react";

/**
 * Tracks an element's content height. Attach the returned callback ref: it measures once on attach,
 * then a ResizeObserver keeps it current. Height is 0 until the element is attached.
 */
export function useElementHeight<T extends HTMLElement>(): [(node: T | null) => (() => void) | undefined, number] {
  const [height, setHeight] = useState(0);
  const ref = useCallback((node: T | null) => {
    if (!node) return undefined;
    // Measure right away so the first paint doesn't wait for the observer's first callback.
    setHeight(node.getBoundingClientRect().height);
    const observer = new ResizeObserver(([entry]) => setHeight(entry.contentRect.height));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, height];
}
