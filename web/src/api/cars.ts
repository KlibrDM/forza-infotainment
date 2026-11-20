import { delay } from "@/api/http";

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
