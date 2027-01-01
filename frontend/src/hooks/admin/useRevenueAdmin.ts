import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { generateSnapshots, getTopArticlesByRevenue, listSnapshots } from "@/api/revenue";

export function useTopArticlesByRevenue(days: number) {
  return useQuery({
    queryKey: ["admin", "topArticlesRevenue", days],
    queryFn: () => getTopArticlesByRevenue(days),
  });
}

export function useGenerateSnapshots() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (snapshotDate: string) => generateSnapshots(snapshotDate),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "snapshots"] });
    },
  });
}

export function useSnapshots(articleId: number) {
  return useQuery({
    queryKey: ["admin", "snapshots", articleId],
    queryFn: () => listSnapshots(articleId),
    enabled: !!articleId,
  });
}