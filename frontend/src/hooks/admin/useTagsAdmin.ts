import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { createTag, deleteTag, listTags, type TagCreatePayload } from "@/api/taxonomy";

export function useTagsAdmin() {
  return useQuery({
    queryKey: ["admin", "tags"],
    queryFn: () => listTags(),
  });
}

export function useCreateTag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: TagCreatePayload) => createTag(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "tags"] });
      queryClient.invalidateQueries({ queryKey: ["tags"] });
    },
  });
}

export function useDeleteTag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteTag(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "tags"] });
      queryClient.invalidateQueries({ queryKey: ["tags"] });
    },
  });
}