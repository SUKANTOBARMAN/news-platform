import { useQuery } from "@tanstack/react-query";

import { getCategoryBySlug, listCategories, listTags } from "@/api/taxonomy";

export function useCategories(topLevelOnly = false) {
  return useQuery({
    queryKey: ["categories", topLevelOnly],
    queryFn: () => listCategories(topLevelOnly),
  });
}

export function useCategory(slug: string) {
  return useQuery({
    queryKey: ["category", slug],
    queryFn: () => getCategoryBySlug(slug),
    enabled: !!slug,
  });
}

export function useTags() {
  return useQuery({
    queryKey: ["tags"],
    queryFn: listTags,
  });
}

/** পুরো ক্যাটাগরি ট্রি (parent+child সব) -- নেভিগেশন ড্রপডাউনের জন্য দরকার। */
export function useAllCategoriesTree() {
  return useQuery({
    queryKey: ["categories", "all"],
    queryFn: () => listCategories(false),
  });
}