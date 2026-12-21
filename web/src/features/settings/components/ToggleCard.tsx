import type { ReactNode } from "react";

import { Checkbox } from "@/components/ui/checkbox";

type ToggleCardProps = {
  id: string;
  title: string;
  /** Shown after the title, e.g. an "Experimental" badge. */
  badge?: ReactNode;
  description: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  children?: ReactNode;
};

/** A feature switch: the whole card is the label, so it is one large touch target. */
export function ToggleCard({ id, title, badge, description, checked, onCheckedChange, children }: ToggleCardProps) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-4 rounded-xl bg-muted/40 px-4 py-4 select-none">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(v) => onCheckedChange(v === true)}
        className="mt-0.5 size-6 rounded-md [&_svg]:size-4!"
      />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
          {title}
          {badge}
        </p>
        <p className="text-xs text-muted-foreground">{description}</p>
        {children}
      </div>
    </label>
  );
}
