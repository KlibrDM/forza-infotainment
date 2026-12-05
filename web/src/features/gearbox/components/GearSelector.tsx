import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type Modifier,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useMemo, useRef } from "react";

import { useTelemetryLink } from "@/features/telemetry/useTelemetryLink";
import { useElementHeight } from "@/hooks/useElementHeight";
import { useDisplayedGear } from "@/features/gearbox/hooks/useDisplayedGear";
import { useGearChange } from "@/features/gearbox/hooks/useGearChange";
import {
  GEAR_SELECT_MAX_SPEED_KMH,
  gearSlot,
  type GearSlot,
  type GearTarget,
} from "@/features/gearbox/lib/gearChange";
import { CHEVRON_GAP_PX, EDGE_PX, selectorLayout } from "@/features/gearbox/lib/selectorLayout";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

const KNOB_ID = "gear-knob";

function Placeholder({ target, label, top }: { target: GearTarget; label: string; top: number }) {
  const { setNodeRef, isOver } = useDroppable({ id: target });
  return (
    <div
      ref={setNodeRef}
      style={{ top }}
      className={cn(
        "absolute left-0 flex size-12 items-center justify-center rounded-full border-2 border-dashed text-base font-semibold transition-colors",
        isOver ? "border-primary text-primary" : "border-muted-foreground/40 text-muted-foreground/70",
      )}
    >
      {label}
    </div>
  );
}

/** The knob with its two chevrons; the group moves (and is dragged) as one, but only the knob is the drag handle. */
function Knob({ slot, label, disabled, top }: { slot: GearSlot; label: string; disabled: boolean; top: number }) {
  const { setNodeRef, attributes, listeners, transform, isDragging } = useDraggable({ id: KNOB_ID, disabled });
  const chevron = "size-5 transition-colors";
  // Slot position and drag offset share ONE transform, so a drop is a single compositor animation from
  // where the knob was released to its slot. (Animating `top` alongside the drag transform looked fine
  // on desktop but flickered on phones, where the two run on different threads and drift apart.)
  const y = top - EDGE_PX + (transform?.y ?? 0);
  return (
    <div
      className="absolute top-0 left-0 z-10 flex w-12 flex-col items-center will-change-transform"
      style={{
        gap: CHEVRON_GAP_PX,
        transform: `translate3d(0, ${y}px, 0)`,
        transition: isDragging ? "none" : "transform 200ms ease",
      }}
    >
      <ChevronUp
        aria-hidden
        className={cn(chevron, slot === "drive" ? "text-primary" : "text-muted-foreground/60")}
        strokeWidth={2.5}
      />
      <div
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Gear ${label}. Drag up for drive, down for reverse.`}
        className={cn(
          "flex size-12 touch-none items-center justify-center rounded-full text-lg font-bold tabular-nums shadow-md select-none",
          slot === "neutral" ? "bg-muted text-foreground" : "bg-primary text-primary-foreground",
          !disabled && "cursor-grab",
          isDragging && "cursor-grabbing shadow-lg ring-4 ring-primary/30",
        )}
      >
        {label}
      </div>
      <ChevronDown
        aria-hidden
        className={cn(chevron, slot === "reverse" ? "text-primary" : "text-muted-foreground/60")}
        strokeWidth={2.5}
      />
    </div>
  );
}

/**
 * Tesla-style drag selector: drag the knob up into [D] for drive or down into [R] for reverse.
 * Only below 15 km/h with live telemetry and game controls on (Settings → Features); the knob follows the actual gear
 * otherwise.
 * Fills the height it is given: [D] and [R] spread apart on tall screens and move closer on short ones.
 */
export function GearSelector() {
  const { pending, change } = useGearChange();
  // While a drag-initiated change runs, the N the game passes through (1 -> N -> R) is never shown.
  const gear = useDisplayedGear(pending !== null);
  const slow = useTelemetryStore((s) => (s.packet?.derived.speedKmh ?? Infinity) < GEAR_SELECT_MAX_SPEED_KMH);
  const live = useTelemetryLink() === "live";
  const gameControls = useSettingsStore((s) => s.gameControls);
  const trackRef = useRef<HTMLDivElement>(null);
  const [areaRef, available] = useElementHeight<HTMLDivElement>();
  const layout = useMemo(() => selectorLayout(available), [available]);
  const { knobTop } = layout;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor), // dnd-kit's screen-reader instructions describe the keyboard controls
  );

  /** Keeps the knob between the [D] and [R] slots (the chevrons may overhang the track ends). */
  const restrictToSlots = useMemo<Modifier>(
    () =>
      ({ transform, draggingNodeRect }) => {
        const track = trackRef.current?.getBoundingClientRect();
        if (!track || !draggingNodeRect) return transform;
        const min = track.top + knobTop.drive - draggingNodeRect.top;
        const max = track.top + knobTop.reverse - draggingNodeRect.top;
        return { ...transform, y: Math.min(max, Math.max(min, transform.y)) };
      },
    [knobTop],
  );

  const actual = gear === undefined ? null : gearSlot(gear);
  const slot: GearSlot = pending ?? actual ?? "neutral";
  const label = gear === undefined ? "P" : gear === 0 ? "R" : gear >= 11 ? "N" : String(gear);
  const disabled = !gameControls || !live || gear === undefined || !slow || pending !== null;

  const onDragEnd = ({ over }: DragEndEvent) => {
    const target = over?.id;
    if (disabled || (target !== "drive" && target !== "reverse") || target === actual) return;
    change(target);
  };

  return (
    <div ref={areaRef} className="h-full w-12">
      {/* Wait for the first measurement so the knob doesn't animate in from a guessed position. */}
      {available > 0 && (
        <DndContext sensors={sensors} modifiers={[restrictToVerticalAxis, restrictToSlots]} onDragEnd={onDragEnd}>
          <div ref={trackRef} className="relative w-12" style={{ height: layout.trackPx }}>
            <Placeholder target="drive" label="D" top={knobTop.drive} />
            <Placeholder target="reverse" label="R" top={knobTop.reverse} />
            <Knob slot={slot} label={label} disabled={disabled} top={knobTop[slot]} />
          </div>
        </DndContext>
      )}
    </div>
  );
}
