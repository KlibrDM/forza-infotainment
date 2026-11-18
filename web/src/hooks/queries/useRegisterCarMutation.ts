import { useMutation, useQueryClient } from "@tanstack/react-query";

import { registerCar, type RegisterCarPayload, type RegisteredCar } from "@/api/cars";
import { mutationKeys, queryKeys } from "@/hooks/queries/queryKeys";

export function useRegisterCarMutation() {
  const queryClient = useQueryClient();
  return useMutation<RegisteredCar, Error, RegisterCarPayload>({
    mutationKey: mutationKeys.registerCar,
    mutationFn: registerCar,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.cars.all }),
  });
}
