import { NO_CLASS_COLOR, NO_CLASS_TEXT_COLOR, classColor, classFromPi } from "@/features/vehicle/lib/carClass";
import { cn } from "@/lib/utils";

/** Class + PI badge, styled like the vehicle panel's. The class comes from the PI (FH6 ranges, `classFromPi`). */
export function PiBadge({ rating, className }: { rating: number; className?: string }) {
  const cls = classFromPi(rating);
  const color = cls ? classColor(cls) : NO_CLASS_COLOR;
  return (
    <span
      className={cn("inline-flex shrink-0 overflow-hidden rounded-md border-2 text-sm font-bold", className)}
      style={{ borderColor: color }}
    >
      <span
        className="min-w-8 px-2 py-0.5 text-center"
        style={{
          backgroundColor: color,
          color: cls ? "#fff" : NO_CLASS_TEXT_COLOR,
        }}
      >
        {cls ?? "-"}
      </span>
      <span className="bg-background px-2 py-0.5 tabular-nums">{rating > 0 ? rating : "---"}</span>
    </span>
  );
}
