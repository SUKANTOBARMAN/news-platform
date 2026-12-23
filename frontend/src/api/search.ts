import { apiClient } from "@/api/client";
import type { ArticleListItem } from "@/types";

export async function searchArticles(query: string): Promise<ArticleListItem[]> {
  if (!query || query.trim().length < 2) return [];
  const { data } = await apiClient.get<ArticleListItem[]>("/public/search/", {
    params: { q: query },
  });
  return data;
}