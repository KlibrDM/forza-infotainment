import { Columns2, Loader2, Maximize2, X } from "lucide-react";
import { Suspense, useEffect } from "react";

import { ErrorBoundary } from "@/app/ErrorBoundary";
import { Button } from "@/components/ui/button";
import { SCREENS } from "@/features/screens/registry";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/uiStore";

/** Split view needs at least this width (Tailwind's `lg`); narrower screens always show screens full over the map. */
const SPLIT_VIEW_QUERY = "(min-width: 1024px)";

/**
 * Renders the active dock screen as an overlay. Positioned inside <main>:
 *  - "map" coverage: over the map column only
 *  - "map-and-details": over the details panel and the map
 *  - split view ("splittable" screens): in the layout flow next to the map, so the map shrinks to half of its
 *    column and stays fully usable. It must stay the last child of <main> for this. Only from 1024 px wide: below
 *    that the screen shows full and the split button is hidden. The saved preference is kept, so widening the
 *    screen again brings split view back.
 * The gear rail and dock always stay visible and usable.
 */
export function ScreenHost() {
  const activeScreen = useUiStore((s) => s.activeScreen);
  const closeScreen = useUiStore((s) => s.closeScreen);
  const splitView = useUiStore((s) => s.splitView);
  const toggleSplitView = useUiStore((s) => s.toggleSplitView);
  const canSplit = useMediaQuery(SPLIT_VIEW_QUERY);

  useEffect(() => {
    if (!activeScreen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeScreen();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeScreen, closeScreen]);

  if (!activeScreen) return null;
  const { title, icon: Icon, coverage, splittable, component: Screen } = SCREENS[activeScreen];
  const showSplitButton = splittable === true && canSplit;
  const split = showSplitButton && splitView;

  return (
    <div
      key={activeScreen}
      role="dialog"
      aria-modal="false"
      aria-label={title}
      className={cn(
        "z-[1100] flex flex-col overflow-hidden rounded-2xl bg-panel shadow-2xl backdrop-blur-xl",
        "animate-in duration-200 fade-in-0 slide-in-from-bottom-4",
        split
          ? "relative min-w-0 flex-1"
          : cn("absolute top-2 right-2 bottom-0", coverage === "map" ? "left-[calc(var(--details-w)+1rem)]" : "left-2"),
      )}
    >
      <header className="flex shrink-0 items-center gap-3 px-5 py-3">
        <Icon className="size-5 text-muted-foreground" />
        <h2 className="flex-1 truncate text-lg font-semibold">{title}</h2>
        {showSplitButton && (
          <Button
            variant="ghost"
            size="icon-lg"
            className="size-11"
            aria-label={split ? "Exit split view" : "Split view"}
            aria-pressed={split}
            onClick={toggleSplitView}
          >
            {split ? <Maximize2 className="size-5" /> : <Columns2 className="size-5" />}
          </Button>
        )}
        <Button variant="ghost" size="icon-lg" className="size-11" aria-label={`Close ${title}`} onClick={closeScreen}>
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
