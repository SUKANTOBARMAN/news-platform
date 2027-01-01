import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getMyDeletionRequest,
  listMyDataExports,
  requestDataExport,
  requestDeletion,
} from "@/api/compliance";

export function useMyDeletionRequest() {
  const token = localStorage.getItem("access_token");
  return useQuery({
    queryKey: ["myDeletionRequest"],
    queryFn: getMyDeletionRequest,
    enabled: !!token,
    retry: false,
  });
}

export function useRequestDeletion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason?: string) => requestDeletion(reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myDeletionRequest"] });
    },
  });
}

export function useMyDataExports() {
  const token = localStorage.getItem("access_token");
  return useQuery({
    queryKey: ["myDataExports"],
    queryFn: listMyDataExports,
    enabled: !!token,
  });
}

export function useRequestDataExport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: requestDataExport,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myDataExports"] });
    },
  });
}