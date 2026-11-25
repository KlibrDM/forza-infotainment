import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** One category card on the Live stats screen. */
export function StatGroup({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: ReactNode }) {
  return (
    <section className="@container space-y-3 rounded-2xl bg-muted/40 p-4" aria-label={title}>
      <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        <Icon className="size-4" />
        {title}
      </h3>
      {children}
    </section>
  );
}
