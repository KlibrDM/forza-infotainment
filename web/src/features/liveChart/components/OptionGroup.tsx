import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

/** A small labelled choice (label above its buttons), such as the time frame or the update rate. */
export function OptionGroup<T extends number>({
  label,
  options,
  value,
  onChange,
  format = String,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  format?: (value: T) => string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <ToggleGroup
        type="single"
        variant="outline"
        value={String(value)}
        onValueChange={(v) => {
          const picked = options.find((o) => String(o) === v);
          if (picked !== undefined) onChange(picked);
        }}
        aria-label={label}
      >
        {options.map((o) => (
          <ToggleGroupItem key={o} value={String(o)} className="h-11 min-w-12 px-3 tabular-nums">
            {format(o)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
