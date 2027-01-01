import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { createFlag, listAllFlags, updateFlag, type FlagCreatePayload } from "@/api/experiments";

export function useAllFlags() {
  return useQuery({
    queryKey: ["admin", "flags"],
    queryFn: listAllFlags,
  });
}

export function useCreateFlag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: FlagCreatePayload) => createFlag(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "flags"] });
      queryClient.invalidateQueries({ queryKey: ["featureFlags"] });
    },
  });
}

export function useUpdateFlag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      flagId,
      payload,
    }: {
      flagId: number;
      payload: { is_enabled?: boolean; rollout_percentage?: number };
    }) => updateFlag(flagId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "flags"] });
      queryClient.invalidateQueries({ queryKey: ["featureFlags"] });
    },
  });
}