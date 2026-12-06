import { Maximize, Smartphone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useFullscreen } from "@/hooks/useFullscreen";

/**
 * Covers the app on phones in portrait (the `narrow-portrait` variant in `index.css`), where the layout cannot fit.
 * Pure CSS decides when it shows, so it appears and disappears with rotation. Where fullscreen exists (Android), the
 * button enters fullscreen and locks to landscape in one tap; iPhone Safari has no fullscreen, so only the text shows.
 */
export function LandscapeOverlay() {
  const { isFullscreen, supported, enter } = useFullscreen();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="landscape-overlay-title"
      className="fixed inset-0 z-[2000] hidden flex-col items-center justify-center gap-6 bg-background p-8 text-center text-foreground narrow-portrait:flex"
    >
      <Smartphone className="size-16 rotate-90 text-primary" aria-hidden />
      <div className="flex max-w-xs flex-col gap-2">
        <h2 id="landscape-overlay-title" className="text-xl font-semibold">
          Turn your device sideways
        </h2>
        <p className="text-sm text-muted-foreground">
          Forza Infotainment needs landscape orientation to fit everything on screen.
          {supported && !isFullscreen
            ? " Rotate your device, or go fullscreen to switch to landscape."
            : " If it does not turn, switch off the rotation lock."}
        </p>
      </div>
      {supported && !isFullscreen && (
        <Button size="lg" className="h-12 px-6 text-base" onClick={enter}>
          <Maximize />
          Go fullscreen
        </Button>
      )}
    </div>
  );
}
