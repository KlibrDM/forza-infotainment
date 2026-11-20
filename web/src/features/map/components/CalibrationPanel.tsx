import { Crosshair, Download, LocateFixed, Plus, RotateCcw, Trash2, Upload, X } from "lucide-react";
import { useRef, type ChangeEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { MAP_CONFIG } from "@/config/map";
import type { MapProjection } from "@/features/map/hooks/useMapProjection";
import {
  parseCalibration,
  pixelsPerMetre,
  serializeCalibration,
  type CalibrationMethod,
  type CalibrationPoint,
} from "@/lib/map/calibration";
import { cn } from "@/lib/utils";
import { selectActiveCalibration, useMapCalibrationStore } from "@/stores/mapCalibrationStore";
import { useTelemetryStore } from "@/stores/telemetryStore";
import { useUiStore } from "@/stores/uiStore";

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();

function useLiveWorldPosition() {
  const x = useTelemetryStore((s) => s.packet?.positionX);
  const z = useTelemetryStore((s) => s.packet?.positionZ);
  return x !== undefined && z !== undefined ? { x, z } : null;
}

function quality(rms: number | undefined, used: number) {
  if (rms === undefined) return { label: "Not calibrated", tone: "text-destructive" };
  if (used <= 3) return { label: "Exact fit - add more points to verify", tone: "text-warning" };
  if (rms < 5) return { label: "Excellent", tone: "text-success" };
  if (rms < 15) return { label: "Good", tone: "text-success" };
  if (rms < 40) return { label: "Fair - check the worst point", tone: "text-warning" };
  return { label: "Poor - a point is probably misplaced", tone: "text-destructive" };
}

function PointRow({
  point,
  index,
  selected,
  residual,
}: {
  point: CalibrationPoint;
  index: number;
  selected: boolean;
  residual: number | undefined;
}) {
  const live = useLiveWorldPosition();
  const selectPoint = useMapCalibrationStore((s) => s.selectPoint);
  const updateWorld = useMapCalibrationStore((s) => s.updateWorld);
  const removePoint = useMapCalibrationStore((s) => s.removePoint);

  const onWorld = (axis: "x" | "z") => (e: ChangeEvent<HTMLInputElement>) => {
    const value = Number(e.target.value);
    if (Number.isFinite(value)) updateWorld(point.id, { ...point.world, [axis]: value });
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => selectPoint(selected ? null : point.id)}
      onKeyDown={(e) => e.key === "Enter" && selectPoint(point.id)}
      className={cn(
        "space-y-2 rounded-xl border p-2.5 transition-colors",
        selected ? "border-warning bg-warning/10" : "border-border bg-muted/30 hover:bg-muted/60",
      )}
    >
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white",
            selected ? "bg-warning" : "bg-primary",
          )}
        >
          {index + 1}
        </span>
        <span className="flex-1 truncate text-sm font-medium">{point.label ?? `Point ${index + 1}`}</span>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Use current car position"
          title="Use current car position"
          disabled={!live}
          onClick={(e) => {
            e.stopPropagation();
            if (live) updateWorld(point.id, { x: Math.round(live.x * 10) / 10, z: Math.round(live.z * 10) / 10 });
          }}
        >
          <LocateFixed />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Remove point"
          onClick={(e) => {
            e.stopPropagation();
            removePoint(point.id);
          }}
        >
          <Trash2 />
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2" onClick={(e) => e.stopPropagation()}>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          X
          <Input type="number" step="0.1" className="h-7 text-xs" value={point.world.x} onChange={onWorld("x")} />
        </label>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          Z
          <Input type="number" step="0.1" className="h-7 text-xs" value={point.world.z} onChange={onWorld("z")} />
        </label>
      </div>
      <p className="text-xs text-muted-foreground tabular-nums">
        {point.image ? (
          <>
            Map px ({fmt(point.image.x)}, {fmt(point.image.y)})
            {residual !== undefined && (
              <span className={residual > 15 ? "text-warning" : undefined}> · error {residual.toFixed(1)} px</span>
            )}
          </>
        ) : selected ? (
          <span className="font-medium text-warning">Tap the matching spot on the map</span>
        ) : (
          "Not placed on the map yet - select, then tap the map"
        )}
      </p>
    </div>
  );
}

/** Side panel for building a world -> map calibration from reference points. */
export function CalibrationPanel({ projection }: { projection: MapProjection }) {
  const calibration = useMapCalibrationStore(selectActiveCalibration);
  const selectedId = useMapCalibrationStore((s) => s.selectedPointId);
  const store = useMapCalibrationStore.getState;
  const setMapMode = useUiStore((s) => s.setMapMode);
  const live = useLiveWorldPosition();
  const fileInput = useRef<HTMLInputElement>(null);

  const { result } = projection;
  const q = quality(result?.rmsError, result?.usedPoints ?? 0);
  const completeCount = calibration.points.filter((p) => p.image).length;

  const capture = () => {
    if (!live) return;
    store().addPoint({ x: Math.round(live.x * 10) / 10, z: Math.round(live.z * 10) / 10 });
    toast.info("Position captured", { description: "Now tap the same spot on the map." });
  };

  const exportJson = async () => {
    const json = serializeCalibration(calibration);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: `calibration-${MAP_CONFIG.id}.json` });
    a.click();
    URL.revokeObjectURL(url);
    try {
      await navigator.clipboard.writeText(json);
      toast.success("Calibration exported", { description: "Downloaded and copied to the clipboard." });
    } catch {
      toast.success("Calibration exported", { description: "Downloaded as a JSON file." });
    }
  };

  const importJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const data = parseCalibration(await file.text());
      if (data.mapId !== MAP_CONFIG.id) {
        toast.warning("Different map", { description: `File is for "${data.mapId}", imported into "${MAP_CONFIG.id}".` });
      }
      store().replace(data);
      toast.success("Calibration imported");
    } catch (err) {
      toast.error("Import failed", { description: err instanceof Error ? err.message : String(err) });
    }
  };

  return (
    <aside className="absolute inset-y-2 right-2 z-[1000] flex w-[min(360px,calc(100%-1rem))] flex-col overflow-hidden rounded-2xl border bg-background/95 shadow-2xl backdrop-blur animate-in fade-in-0 slide-in-from-right-4">
      <header className="flex items-center gap-2 border-b px-4 py-3">
        <Crosshair className="size-5 text-primary" />
        <div className="flex-1">
          <h2 className="text-sm font-semibold">Map calibration</h2>
          <p className="text-xs text-muted-foreground">{MAP_CONFIG.name}</p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Close calibration" onClick={() => setMapMode("normal")}>
          <X />
        </Button>
      </header>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-4 p-4">
          <ol className="list-decimal space-y-1 pl-4 text-xs text-muted-foreground">
            <li>Drive to a spot you can recognise on the map (junction, bridge, landmark).</li>
            <li>Stop and press <b className="text-foreground">Capture car position</b>.</li>
            <li>Tap the exact same spot on the map. Drag the pin to fine-tune.</li>
            <li>Repeat for 4+ points spread far apart across the map.</li>
          </ol>

          <div className="rounded-xl bg-muted/40 p-3">
            <p className="text-xs text-muted-foreground">Car world position</p>
            <p className="font-mono text-sm tabular-nums">
              {live ? `X ${fmt(live.x)}  ·  Z ${fmt(live.z)}` : "No live position"}
            </p>
            <div className="mt-2 flex gap-2">
              <Button className="flex-1" onClick={capture} disabled={!live}>
                <LocateFixed /> Capture car position
              </Button>
              <Button variant="outline" size="icon" aria-label="Add manual point" title="Add manual point" onClick={() => store().addPoint({ x: 0, z: 0 })}>
                <Plus />
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Reference points ({completeCount}/{calibration.points.length})
              </h3>
            </div>
            {calibration.points.length === 0 && (
              <p className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
                No points yet. Capture at least 2 (3+ recommended).
              </p>
            )}
            {calibration.points.map((point, i) => (
              <PointRow
                key={point.id}
                point={point}
                index={i}
                selected={point.id === selectedId}
                residual={result?.residuals[point.id]}
              />
            ))}
          </div>

          <div className="space-y-1 rounded-xl bg-muted/40 p-3 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Fit</span>
              <span className={cn("font-medium", q.tone)}>{q.label}</span>
            </div>
            {result && (
              <>
                <div className="flex justify-between tabular-nums">
                  <span className="text-muted-foreground">Method</span>
                  <span>
                    {result.method} · {result.usedPoints} pts
                  </span>
                </div>
                <div className="flex justify-between tabular-nums">
                  <span className="text-muted-foreground">RMS error</span>
                  <span>{result.rmsError.toFixed(2)} px</span>
                </div>
                <div className="flex justify-between tabular-nums">
                  <span className="text-muted-foreground">Scale</span>
                  <span>{pixelsPerMetre(result.transform).toFixed(4)} px/m</span>
                </div>
              </>
            )}
          </div>

          <Separator />

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Fit method</Label>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                value={calibration.method}
                onValueChange={(v) => v && store().setMethod(v as CalibrationMethod)}
                className="w-full"
              >
                <ToggleGroupItem value="auto" className="flex-1">Auto</ToggleGroupItem>
                <ToggleGroupItem value="similarity" className="flex-1">Similarity</ToggleGroupItem>
                <ToggleGroupItem value="affine" className="flex-1">Affine</ToggleGroupItem>
              </ToggleGroup>
              <p className="text-[11px] text-muted-foreground">
                Similarity keeps proportions (2+ points). Affine also corrects stretched images (3+ points).
              </p>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <Label htmlFor="cal-mirror" className="text-xs">Mirror Z axis</Label>
                <p className="text-[11px] text-muted-foreground">Similarity only. Flip if the car moves the wrong way.</p>
              </div>
              <Switch id="cal-mirror" checked={calibration.mirror} onCheckedChange={(v) => store().setMirror(v)} />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <Label>Arrow heading offset</Label>
                <span className="tabular-nums text-muted-foreground">{calibration.headingOffsetDeg}°</span>
              </div>
              <Slider
                min={-180}
                max={180}
                step={1}
                value={[calibration.headingOffsetDeg]}
                onValueChange={([v]) => store().setHeadingOffset(v)}
              />
            </div>
          </div>
        </div>
      </ScrollArea>

      <footer className="grid grid-cols-3 gap-2 border-t p-3">
        <Button variant="outline" size="sm" onClick={exportJson} disabled={calibration.points.length === 0}>
          <Download /> Export
        </Button>
        <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
          <Upload /> Import
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            store().resetToDefault();
            toast.info("Calibration reset to the shipped default");
          }}
        >
          <RotateCcw /> Reset
        </Button>
        <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={importJson} />
      </footer>
    </aside>
  );
}
