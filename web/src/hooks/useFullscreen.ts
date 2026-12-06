import { useCallback, useEffect, useState } from "react";

/**
 * Fullscreen toggle. Entering fullscreen also locks the screen to landscape (Screen Orientation API), which
 * browsers only allow while fullscreen. Android browsers support the lock; iPadOS Safari and desktops reject it,
 * so the page just keeps following the device there. iPhone Safari has no element fullscreen (`supported` is false).
 */
export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(document.fullscreenElement));
  const supported = typeof document.documentElement.requestFullscreen === "function";

  useEffect(() => {
    const onChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active) unlockOrientation();
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const enter = useCallback(() => {
    if (document.fullscreenElement) return;
    void document.documentElement
      .requestFullscreen({ navigationUI: "hide" })
      .then(() => screen.orientation?.lock?.("landscape"))
      .catch(() => undefined); // fullscreen refused, or the lock is not supported: nothing to do
  }, []);

  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else enter();
  }, [enter]);

  return { isFullscreen, supported, enter, toggle };
}

function unlockOrientation() {
  try {
    screen.orientation?.unlock?.();
  } catch {
    // Not supported: the browser already dropped the lock when fullscreen ended.
  }
}
