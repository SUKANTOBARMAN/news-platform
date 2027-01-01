import { apiClient } from "@/api/client";

export interface ArticleMeta {
  title: string;
  description: string;
  canonical: string;
  robots: string;
  og: Record<string, string>;
  twitter: Record<string, string>;
  json_ld: Record<string, unknown>;
}

export async function getArticleMeta(slug: string): Promise<ArticleMeta> {
  return (await apiClient.get<ArticleMeta>(`/public/seo/articles/${slug}`)).data;
}

export async function getSlugRedirect(slug: string): Promise<{ slug: string }> {
  return (await apiClient.get<{ slug: string }>(`/public/seo/redirect/${slug}`)).data;
}
