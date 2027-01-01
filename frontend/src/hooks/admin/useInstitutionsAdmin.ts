import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createInstitution,
  createType,
  deleteInstitution,
  listInstitutionsAdmin,
  listTypesAdmin,
  updateInstitution,
  updateType,
  deleteType,
} from "@/api/institutionsAdmin";

export function useTypesAdmin() {
  return useQuery({ queryKey: ["admin", "institutionTypes"], queryFn: listTypesAdmin });
}

export function useInstitutionsAdmin() {
  return useQuery({ queryKey: ["admin", "institutions"], queryFn: listInstitutionsAdmin });
}

function useInvalidate() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ["admin"] });
    queryClient.invalidateQueries({ queryKey: ["institutions"] });
    queryClient.invalidateQueries({ queryKey: ["institutionTypes"] });
  };
}

export function useCreateType() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: createType, onSuccess: invalidate });
}

export function useUpdateType() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: { name?: string; sort_order?: number } }) =>
      updateType(id, payload),
    onSuccess: invalidate,
  });
}

export function useDeleteType() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: deleteType, onSuccess: invalidate });
}

export function useCreateInstitution() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: createInstitution, onSuccess: invalidate });
}

export function useUpdateInstitution() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Record<string, unknown> }) =>
      updateInstitution(id, payload),
    onSuccess: invalidate,
  });
}

export function useDeleteInstitution() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: deleteInstitution, onSuccess: invalidate });
}