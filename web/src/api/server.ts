import { http } from "@/api/http";
import type { ServerStatus } from "@/types/telemetry";

/** Status of the Python host app (served by forza_infotainment/server/web.py). */
export const getServerStatus = (signal?: AbortSignal) => http<ServerStatus>("/api/status", { signal });
