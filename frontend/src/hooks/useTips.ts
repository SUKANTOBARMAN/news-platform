import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { checkTipStatus, listTips, submitTip, updateTipStatus } from "@/api/tips";

export function useSubmitTip() {
  return useMutation({
    mutationFn: ({ message, category }: { message: string; category: string }) =>
      submitTip(message, category),
  });
}

export function useCheckTipStatus(trackingCode: string) {
  return useQuery({
    queryKey: ["tipStatus", trackingCode],
    queryFn: () => checkTipStatus(trackingCode),
    enabled: !!trackingCode && trackingCode.length > 10,
    retry: false,
  });
}

export function useAdminTips(statusFilter?: string) {
  return useQuery({
    queryKey: ["admin", "tips", statusFilter],
    queryFn: () => listTips(statusFilter),
  });
}

export function useUpdateTipStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tipId, status }: { tipId: number; status: string }) => updateTipStatus(tipId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "tips"] });
    },
  });
}