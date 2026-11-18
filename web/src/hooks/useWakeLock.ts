import { useEffect } from "react";

/**
 * Keeps the screen on while `enabled` (Screen Wake Lock API).
 * Requires a secure context (https or localhost); silently no-ops otherwise.
 */
export function useWakeLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !("wakeLock" in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    const acquire = async () => {
      try {
        sentinel = await navigator.wakeLock.request("screen");
        if (cancelled) void sentinel.release();
      } catch {
        // Not allowed (insecure origin, battery saver...) - ignore.
      }
    };
    // The lock is released when the tab is hidden; re-acquire on return.
    const onVisible = () => document.visibilityState === "visible" && void acquire();

    void acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void sentinel?.release();
    };
  }, [enabled]);
}
