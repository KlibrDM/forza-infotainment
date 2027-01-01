import {
  DndContext,
  PointerSensor,
  useDraggable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type Modifier,
} from "@dnd-kit/core";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { swipeOffset, swipeTarget } from "@/features/vehicle/lib/swipe";
import { VEHICLE_VIEW_IDS, type VehicleViewId } from "@/features/vehicle/lib/vehicleViews";
import { VEHICLE_VIEWS } from "@/features/vehicle/views";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/uiStore";

const COUNT = VEHICLE_VIEW_IDS.length;
const SLIDE_MS = 250;

/** dnd-kit's default screen reader messages are about picking up and dropping items; the dots are the accessible way. */
const silent = () => undefined;
const ACCESSIBILITY = {
  announcements: { onDragStart: silent, onDragOver: silent, onDragEnd: silent, onDragCancel: silent },
};

/** The row of views, side by side. Follows the finger during a swipe, then slides to the active view. */
function Track({ index, children }: { index: number; children: ReactNode }) {
  // Not dnd-kit's `attributes`: they would announce the views as one draggable button.
  const { setNodeRef, listeners, transform, isDragging } = useDraggable({ id: "vehicle-views" });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      // `pan-y`: the browser keeps vertical swipes, which scroll the panel.
      className={cn(
        "flex h-full touch-pan-y select-none",
        isDragging ? "cursor-grabbing" : "transition-transform ease-out motion-reduce:transition-none",
      )}
      style={{
        transform: `translateX(calc(${-index * 100}% + ${transform?.x ?? 0}px))`,
        // No duration while dragging, or the views would lag behind the finger.
        transitionDuration: isDragging ? undefined : `${SLIDE_MS}ms`,
      }}
    >
      {children}
    </div>
  );
}

/**
 * The lower part of the vehicle panel: swipe (or drag with a mouse) between the views in `VEHICLE_VIEWS`, or click
 * the dots. The chosen view is remembered (`uiStore`).
 *
 * Takes the height its flex parent leaves over. It is a size container: everything is hidden when there is too little
 * room to draw a view (short screens such as phones) instead of shrinking it to a speck or forcing a scroll.
 */
export function VehicleViews() {
  const active = useUiStore((s) => s.vehicleView);
  const setView = useUiStore((s) => s.setVehicleView);
  const index = VEHICLE_VIEW_IDS.indexOf(active);

  // Views redraw on every telemetry frame, so the others exist only while they can be seen: during a swipe or slide.
  const [moving, setMoving] = useState(false);
  const settleTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(settleTimer.current), []);

  const viewport = useRef<HTMLDivElement>(null);
  const dragStart = useRef(0);
  // Sideways only: a mostly vertical movement never starts a swipe.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: { x: 8 }, tolerance: { y: 16 } } }),
  );
  const modifiers = useMemo<Modifier[]>(
    () => [
      ({ transform }) => ({
        ...transform,
        x: swipeOffset(transform.x, index, COUNT, viewport.current?.clientWidth ?? 0),
        y: 0,
      }),
    ],
    [index],
  );

  const startMoving = () => {
    window.clearTimeout(settleTimer.current);
    setMoving(true);
  };
  const slideTo = (id: VehicleViewId) => {
    startMoving();
    settleTimer.current = window.setTimeout(() => setMoving(false), SLIDE_MS + 50);
    setView(id);
  };

  const onDragStart = () => {
    dragStart.current = performance.now();
    startMoving();
  };
  const onDragEnd = ({ delta }: DragEndEvent) => {
    const ms = performance.now() - dragStart.current;
    slideTo(VEHICLE_VIEW_IDS[swipeTarget(delta.x, ms, index, COUNT, viewport.current?.clientWidth ?? 0)]);
  };

  return (
    // The negative margins cancel the panel's padding, so views slide out at the panel's edge.
    <div className="-mx-4 min-h-0 flex-1 [container-type:size]">
      <div
        ref={viewport}
        role="group"
        aria-label="Vehicle views"
        className="relative h-full overflow-hidden [@container(max-height:184px)]:hidden"
      >
        <DndContext
          sensors={sensors}
          modifiers={modifiers}
          autoScroll={false}
          accessibility={ACCESSIBILITY}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragCancel={() => slideTo(active)}
        >
          <Track index={index}>
            {VEHICLE_VIEW_IDS.map((id) => {
              const View = VEHICLE_VIEWS[id].component;
              return (
                <div key={id} className="h-full w-full shrink-0 px-4" aria-hidden={id !== active}>
                  {(id === active || moving) && <View />}
                </div>
              );
            })}
          </Track>
        </DndContext>

        {/* Small on purpose: on touch screens the views are swiped; the dots are for a mouse. */}
        <div className="absolute inset-x-0 bottom-0 flex justify-center">
          {VEHICLE_VIEW_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-label={VEHICLE_VIEWS[id].label}
              aria-pressed={id === active}
              onClick={() => slideTo(id)}
              className="group p-1.5"
            >
              <span
                className={cn(
                  "block size-2 rounded-full transition-colors",
                  id === active
                    ? "bg-foreground dark:bg-white"
                    : "bg-muted-foreground/50 group-hover:bg-muted-foreground",
                )}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
