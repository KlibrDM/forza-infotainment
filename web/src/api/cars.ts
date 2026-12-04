import { delay, http } from "@/api/http";
import type { CarInfo, CarStats, CarStatsUpdate } from "@/types/cars";

/** Name and personal records for one car ordinal, from the host's car database. */
export const getCar = (ordinal: number, signal?: AbortSignal) => http<CarInfo>(`/api/cars/${ordinal}`, { signal });

/**
 * Save records for one car at one rating (PI). The host stores the values exactly as sent (a worse value replaces a
 * better one, so only send records) and returns the stored row, so the screen can show the saved state.
 */
export const saveCarStats = (ordinal: number, rating: number, stats: CarStatsUpdate) =>
  http<CarStats>(`/api/cars/${ordinal}/stats/${rating}`, { method: "PUT", json: stats });

export type RegisterCarPayload = {
  carOrdinal: number;
  carClass: string;
  performanceIndex: number;
  drivetrain: string;
  numCylinders: number;
};

export type RegisteredCar = RegisterCarPayload & {
  id: string;
  registeredAt: string;
};

/**
 * MOCK - replace the body with a real request, e.g.
 *   return http<RegisteredCar>("/api/cars", { method: "POST", json: payload });
 */
export async function registerCar(payload: RegisterCarPayload): Promise<RegisteredCar> {
  await delay(900);
  return {
    ...payload,
    id: crypto.randomUUID(),
    registeredAt: new Date().toISOString(),
  };
}
