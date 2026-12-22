import { markerStyle } from "@/config/markers";
import { cn } from "@/lib/utils";

/**
 * A marker type's icon as on the map (a white rounded square with the type's image, or its lucide icon in the type's
 * colour): for the marker menu and the marker popup.
 */
export function MarkerBadge({ type, className }: { type: string; className?: string }) {
  const { image, icon: Icon, color } = markerStyle(type);
  return (
    <span aria-hidden className={cn("map-marker shrink-0", className)}>
      {image ? <img src={image} alt="" draggable={false} /> : <Icon style={{ color }} />}
    </span>
  );
}
