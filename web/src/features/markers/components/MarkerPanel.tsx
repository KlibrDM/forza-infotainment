import { Eye, EyeOff, MapPinned, X } from "lucide-react";
import { useMemo } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MARKER_LAYER_ORDER } from "@/config/markers";
import { MarkerBadge } from "@/features/markers/components/MarkerBadge";
import { useMapMarkersQuery } from "@/hooks/queries";
import { groupByLayer, markerTypes, type MarkerTypeInfo } from "@/lib/markers/markers";
import { useMarkerStore } from "@/stores/markerStore";
import { useUiStore } from "@/stores/uiStore";

function TypeRow({ info, visible }: { info: MarkerTypeInfo; visible: boolean }) {
  const setTypeVisible = useMarkerStore((s) => s.setTypeVisible);
  const id = `marker-type-${info.type}`;
  return (
    <label
      htmlFor={id}
      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 py-1 transition-colors active:bg-muted/60"
    >
      <MarkerBadge type={info.type} className={visible ? undefined : "opacity-40 grayscale"} />
      <span className={visible ? "flex-1 text-sm" : "flex-1 text-sm text-muted-foreground"}>{info.label}</span>
      <span className="text-xs text-muted-foreground tabular-nums">{info.count}</span>
      <Checkbox id={id} checked={visible} onCheckedChange={(v) => setTypeVisible(info.type, v === true)} />
    </label>
  );
}

/**
 * Side panel listing every marker type (grouped by layer), to pick which show on the map. Opened with the markers
 * button on the dashboard map or the expanded map; the choice applies to both and is remembered.
 */
export function MarkerPanel() {
  const { data, isPending, isError, refetch } = useMapMarkersQuery();
  const hiddenTypes = useMarkerStore((s) => s.hiddenTypes);
  const setAllVisible = useMarkerStore((s) => s.setAllVisible);
  const setOpen = useUiStore((s) => s.setMarkerMenuOpen);

  const types = useMemo(() => (data ? markerTypes(data.markers, MARKER_LAYER_ORDER) : []), [data]);
  const groups = useMemo(() => groupByLayer(types), [types]);
  const hidden = new Set(hiddenTypes);
  const shown = types.filter((t) => !hidden.has(t.type)).length;
  const allTypes = types.map((t) => t.type);

  return (
    <aside className="absolute inset-y-2 right-2 z-[1000] flex w-[min(360px,calc(100%-1rem))] flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl animate-in fade-in-0 slide-in-from-right-4">
      <header className="flex items-center gap-2 border-b px-4 py-3">
        <MapPinned className="size-5 text-primary" />
        <div className="flex-1">
          <h2 className="text-sm font-semibold">Map markers</h2>
          <p className="text-xs text-muted-foreground">
            {data ? `${shown} of ${types.length} types shown` : "Places to find in the game"}
          </p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Close map markers" onClick={() => setOpen(false)}>
          <X />
        </Button>
      </header>

      {data && (
        <div className="grid grid-cols-2 gap-2 border-b px-4 py-2.5">
          <Button variant="outline" size="sm" disabled={shown === types.length} onClick={() => setAllVisible(allTypes, true)}>
            <Eye /> Show all
          </Button>
          <Button variant="outline" size="sm" disabled={shown === 0} onClick={() => setAllVisible(allTypes, false)}>
            <EyeOff /> Hide all
          </Button>
        </div>
      )}

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-4 p-3">
          {isPending && <p className="p-2 text-sm text-muted-foreground">Loading markers…</p>}
          {isError && (
            <div className="space-y-2 p-2">
              <p className="text-sm text-destructive">The marker list couldn't be loaded.</p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Try again
              </Button>
            </div>
          )}
          {groups.map((group) => {
            const groupTypes = group.types.map((t) => t.type);
            const groupShown = groupTypes.filter((t) => !hidden.has(t)).length;
            const id = `marker-layer-${group.layer}`;
            return (
              <section key={group.layer} className="space-y-0.5">
                {group.types.length > 1 ? (
                  <label htmlFor={id} className="flex min-h-9 cursor-pointer items-center gap-3 px-2">
                    <span className="flex-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                      {group.layer}
                    </span>
                    <Checkbox
                      id={id}
                      aria-label={`All ${group.layer}`}
                      checked={groupShown === groupTypes.length ? true : groupShown === 0 ? false : "indeterminate"}
                      onCheckedChange={() => setAllVisible(groupTypes, groupShown < groupTypes.length)}
                    />
                  </label>
                ) : (
                  <h3 className="flex min-h-9 items-center px-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    {group.layer}
                  </h3>
                )}
                {group.types.map((info) => (
                  <TypeRow key={info.type} info={info} visible={!hidden.has(info.type)} />
                ))}
              </section>
            );
          })}
        </div>
      </ScrollArea>

      <footer className="border-t px-4 py-2.5 text-[11px] text-muted-foreground">
        From a community-made map, not from the game: some places may be missing or slightly off.
      </footer>
    </aside>
  );
}
