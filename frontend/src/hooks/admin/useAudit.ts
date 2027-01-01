import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { type AuditFilters, listAuditLogs, listTrash, purgeTrash, restoreTrash } from "@/api/audit";

export function useAuditLogs(filters: AuditFilters) {
  return useQuery({
    queryKey: ["admin", "audit", "logs", filters],
    queryFn: () => listAuditLogs(filters),
    placeholderData: keepPreviousData,
  });
}

export function useTrash() {
  return useQuery({ queryKey: ["admin", "audit", "trash"], queryFn: () => listTrash() });
}

export function useRestoreTrash() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, id }: { kind: string; id: number }) => restoreTrash(kind, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function usePurgeTrash() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, id }: { kind: string; id: number }) => purgeTrash(kind, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "audit"] }),
  });
}
