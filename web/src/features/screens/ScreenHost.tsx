import { Loader2, X } from "lucide-react";
import { Suspense, useEffect } from "react";

import { ErrorBoundary } from "@/app/ErrorBoundary";
import { Button } from "@/components/ui/button";
import { SCREENS } from "@/features/screens/registry";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/uiStore";

/**
 * Renders the active dock screen as an overlay. Positioned inside <main>:
 *  - "map" coverage: over the map column only
 *  - "map-and-details": over the details panel and the map
 * The gear rail and dock always stay visible and usable.
 */
export function ScreenHost() {
  const activeScreen = useUiStore((s) => s.activeScreen);
  const closeScreen = useUiStore((s) => s.closeScreen);

  useEffect(() => {
    if (!activeScreen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeScreen();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeScreen, closeScreen]);

  if (!activeScreen) return null;
  const { title, icon: Icon, coverage, component: Screen } = SCREENS[activeScreen];

  return (
    <div
      key={activeScreen}
      role="dialog"
      aria-modal="false"
      aria-label={title}
      className={cn(
        "absolute top-2 right-2 bottom-0 z-[1100] flex flex-col overflow-hidden rounded-2xl border bg-background/95 shadow-2xl backdrop-blur-xl",
        "animate-in duration-200 fade-in-0 slide-in-from-bottom-4",
        coverage === "map" ? "left-[calc(var(--details-w)+1rem)]" : "left-2",
      )}
    >
      <header className="flex shrink-0 items-center gap-3 border-b px-5 py-3">
        <Icon className="size-5 text-muted-foreground" />
        <h2 className="flex-1 text-lg font-semibold">{title}</h2>
        <Button variant="ghost" size="icon-lg" aria-label={`Close ${title}`} onClick={closeScreen}>
          <X className="size-5" />
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <ErrorBoundary>
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center">
                <Loader2 className="size-6 animate-spin text-muted-foreground" />
              </div>
            }
          >
            <Screen />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  );
}
