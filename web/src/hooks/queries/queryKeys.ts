/** Central query-key factory - keeps keys consistent for invalidation. */
export const queryKeys = {
  server: {
    all: ["server"] as const,
    status: () => [...queryKeys.server.all, "status"] as const,
  },
  cars: {
    all: ["cars"] as const,
  },
};

export const mutationKeys = {
  registerCar: ["cars", "register"] as const,
};
