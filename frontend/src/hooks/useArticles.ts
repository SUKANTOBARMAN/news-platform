import { useQuery } from "@tanstack/react-query";

import { getArticleBySlug, listArticles, listComments, listTrendingArticles } from "@/api/articles";

export function useArticles(categorySlug?: string, limit = 20) {
  return useQuery({
    queryKey: ["articles", categorySlug, limit],
    queryFn: () => listArticles({ category_slug: categorySlug, limit }),
  });
}

export function useArticle(slug: string) {
  return useQuery({
    queryKey: ["article", slug],
    queryFn: () => getArticleBySlug(slug),
    enabled: !!slug,
  });
}

export function useComments(slug: string) {
  return useQuery({
    queryKey: ["comments", slug],
    queryFn: () => listComments(slug),
    enabled: !!slug,
  });
}


export function useTrendingArticles(limit = 5) {
  return useQuery({
    queryKey: ["trendingArticles", limit],
    queryFn: () => listTrendingArticles(limit),
    staleTime: 2 * 60_000, // ভিউ-কাউন্ট প্রতি রিকোয়েস্টে বদলায় না, ২ মিনিট cache যথেষ্ট
  });
}

export function useInstitutionArticles(institutionSlug: string, limit = 20) {
  return useQuery({
    queryKey: ["articles", "institution", institutionSlug, limit],
    queryFn: () => listArticles({ institution_slug: institutionSlug, limit }),
    enabled: !!institutionSlug,
  });
}

export function useCampusArticles(institutionTypeId: number, limit = 20) {
  return useQuery({
    queryKey: ["articles", "campus", institutionTypeId, limit],
    queryFn: () =>
      listArticles({
        category_slug: "campus",
        institution_type_id: institutionTypeId || undefined,
        limit,
      }),
  });
}