import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { addCorrection, createFactCheck, listCorrections, listFactChecks } from "@/api/integrity";

export function useFactChecks() {
  return useQuery({
    queryKey: ["factChecks"],
    queryFn: listFactChecks,
  });
}

export function useCreateFactCheck() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      claim,
      rating,
      reviewBody,
      articleId,
      claimant,
    }: {
      claim: string;
      rating: string;
      reviewBody: string;
      articleId?: number;
      claimant?: string;
    }) => createFactCheck(claim, rating, reviewBody, articleId, claimant),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["factChecks"] });
    },
  });
}

export function useCorrections(articleId: number) {
  return useQuery({
    queryKey: ["corrections", articleId],
    queryFn: () => listCorrections(articleId),
    enabled: !!articleId,
  });
}

export function useAddCorrection(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      editor_note?: string;
      original_text?: string;
      corrected_text?: string;
      correction_type?: string;
      is_significant?: boolean;
    }) => addCorrection(articleId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["corrections", articleId] });
    },
  });
}