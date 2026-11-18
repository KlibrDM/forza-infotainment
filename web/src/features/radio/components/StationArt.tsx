import { cn } from "@/lib/utils";
import type { RadioStation } from "@/types/radio";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** Generated artwork until real station logos are added. */
export function StationArt({ station, className }: { station: RadioStation; className?: string }) {
  const [a, b] = station.colors;
  return (
    <div
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center rounded-lg font-bold text-white shadow-inner", className)}
      style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}
    >
      {initials(station.name)}
    </div>
  );
}
