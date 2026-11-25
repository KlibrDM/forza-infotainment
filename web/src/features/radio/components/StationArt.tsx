import { Radio } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import type { RadioStation } from "@/types/radio";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** Station logo from the directory, or generated artwork when there is none (or it fails to load). */
export function StationArt({ station, className }: { station: RadioStation | null; className?: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!station) {
    return (
      <div
        aria-hidden
        className={cn("flex shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground", className)}
      >
        <Radio className="size-1/2" />
      </div>
    );
  }

  const showLogo = !!station.favicon && failedSrc !== station.favicon;
  const [a, b] = station.colors;
  return (
    <div
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-lg font-bold text-white shadow-inner",
        showLogo && "bg-white",
        className,
      )}
      style={showLogo ? undefined : { background: `linear-gradient(135deg, ${a}, ${b})` }}
    >
      {showLogo ? (
        <img
          src={station.favicon}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          draggable={false}
          className="size-full object-contain"
          onError={() => setFailedSrc(station.favicon!)}
        />
      ) : (
        initials(station.name)
      )}
    </div>
  );
}
