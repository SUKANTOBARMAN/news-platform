import { useQuery } from "@tanstack/react-query";

import { searchArticles } from "@/api/search";

export function useSearch(query: string) {
  return useQuery({
    queryKey: ["search", query],
    queryFn: () => searchArticles(query),
    enabled: query.trim().length >= 2,
  });
}