import dayjs, { type Dayjs } from "dayjs";
import { useEffect, useState } from "react";

/** Current time, updated at the start of every minute (or every second). */
export function useClock(resolution: "minute" | "second" = "minute"): Dayjs {
  const [now, setNow] = useState(() => dayjs());

  useEffect(() => {
    let timer: number;
    const tick = () => {
      const current = dayjs();
      setNow(current);
      const next = resolution === "minute" ? current.add(1, "minute").startOf("minute") : current.add(1, "second").startOf("second");
      timer = window.setTimeout(tick, next.diff(current) + 5);
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [resolution]);

  return now;
}
