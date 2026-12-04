import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { carFilterValue, toggleClass, type CarFilter } from "@/features/carStats/lib/tableQuery";
import { classColor } from "@/features/vehicle/lib/carClass";
import { useStatsCarsQuery } from "@/hooks/queries";
import { cn } from "@/lib/utils";
import { CAR_CLASSES, type CarClass } from "@/types/cars";

/**
 * Filters above the records table: class checkboxes (none checked = every class) and the car select ("All cars",
 * "Current car", then every car with records).
 */
export function StatsFilters({
  classes,
  onClassesChange,
  car,
  onCarChange,
}: {
  classes: CarClass[];
  onClassesChange: (classes: CarClass[]) => void;
  car: CarFilter;
  onCarChange: (car: CarFilter) => void;
}) {
  const { data: cars } = useStatsCarsQuery();

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="sr-only">Classes</legend>
        {CAR_CLASSES.map((cls) => {
          const checked = classes.includes(cls);
          return (
            <label
              key={cls}
              className={cn(
                "flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-border px-1.5 transition-colors",
                checked ? "bg-muted" : "hover:bg-muted/50",
              )}
            >
              <Checkbox
                aria-label={`Class ${cls}`}
                checked={checked}
                onCheckedChange={(on) => onClassesChange(toggleClass(classes, cls, on === true, CAR_CLASSES))}
              />
              <span
                className="min-w-7 rounded px-1.5 py-0.5 text-center text-xs font-bold text-white"
                style={{ backgroundColor: classColor(cls) }}
              >
                {cls}
              </span>
            </label>
          );
        })}
        {classes.length > 0 && (
          <Button variant="ghost" className="h-11 text-muted-foreground" onClick={() => onClassesChange([])}>
            <X /> Clear
          </Button>
        )}
      </fieldset>

      <Select value={car} onValueChange={(value) => onCarChange(value as CarFilter)}>
        <SelectTrigger className="w-full data-[size=default]:h-11 min-w-0 @2xl:ml-auto @2xl:w-72" aria-label="Car">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" className="z-[1200] max-h-80">
          <SelectItem value="all" className="h-10">
            All cars
          </SelectItem>
          <SelectItem value="current" className="h-10">
            Current car
          </SelectItem>
          {cars && cars.length > 0 && <SelectSeparator />}
          {cars?.map((c) => (
            <SelectItem key={c.ordinal} value={carFilterValue(c.ordinal)} className="h-10">
              {c.name ?? `Car #${c.ordinal}`}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
