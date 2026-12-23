import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  generateDataExport,
  listActivityLogs,
  listAllDataExports,
  listDeletionRequests,
  processDeletionRequest,
} from "@/api/compliance";

export function useDeletionRequests(statusFilter?: string) {
  return useQuery({
    queryKey: ["admin", "deletionRequests", statusFilter],
    queryFn: () => listDeletionRequests(statusFilter),
  });
}

export function useProcessDeletionRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (requestId: number) => processDeletionRequest(requestId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "deletionRequests"] });
    },
  });
}

export function useAllDataExports() {
  return useQuery({
    queryKey: ["admin", "dataExports"],
    queryFn: listAllDataExports,
  });
}

export function useGenerateDataExport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (exportId: number) => generateDataExport(exportId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "dataExports"] });
    },
  });
}

export function useActivityLogs(params?: { entity_type?: string; action?: string }) {
  return useQuery({
    queryKey: ["admin", "activityLogs", params],
    queryFn: () => listActivityLogs(params),
  });
}