import { Gauge } from "lucide-react";

import { cn } from "@/lib/utils";

/** A cluster's screenshot for the picker (2:1), or a placeholder while it has none. */
export function ClusterPreview({ name, preview, className }: { name: string; preview?: string; className?: string }) {
  if (preview) {
    return (
      <img
        src={preview}
        alt={`${name} preview`}
        loading="lazy"
        draggable={false}
        className={cn("aspect-[2/1] w-full bg-black object-cover", className)}
      />
    );
  }
  return (
    <div
      role="img"
      aria-label={`${name} (no preview yet)`}
      className={cn(
        "flex aspect-[2/1] w-full items-center justify-center bg-[radial-gradient(circle_at_50%_60%,#27272a,#000_70%)]",
        className,
      )}
    >
      <Gauge className="size-14 text-white/35" strokeWidth={1.25} aria-hidden />
    </div>
  );
}
