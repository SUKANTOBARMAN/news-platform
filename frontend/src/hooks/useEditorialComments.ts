import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { addEditorialComment, listEditorialComments, resolveEditorialCommentThread } from "@/api/articles";

export function useEditorialComments(articleId: number) {
  return useQuery({
    queryKey: ["editorialComments", articleId],
    queryFn: () => listEditorialComments(articleId),
    enabled: !!articleId,
  });
}

export function useAddEditorialComment(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ commentKey, body }: { commentKey: string; body: string }) =>
      addEditorialComment(articleId, commentKey, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["editorialComments", articleId] }),
  });
}

export function useResolveEditorialCommentThread(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (commentKey: string) => resolveEditorialCommentThread(articleId, commentKey),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["editorialComments", articleId] }),
  });
}