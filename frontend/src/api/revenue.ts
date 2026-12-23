import { apiClient } from "@/api/client";
import type { ContentSnapshot, TopArticleRevenue } from "@/types";

export async function getTopArticlesByRevenue(
  days = 30,
  limit = 10,
): Promise<TopArticleRevenue[]> {
  const { data } = await apiClient.get<TopArticleRevenue[]>("/admin/revenue/top-articles", {
    params: { days, limit },
  });
  return data;
}

export async function generateSnapshots(snapshotDate: string): Promise<ContentSnapshot[]> {
  const { data } = await apiClient.post<ContentSnapshot[]>(
    "/admin/revenue/snapshots/generate",
    null,
    { params: { snapshot_date: snapshotDate } },
  );
  return data;
}

export async function listSnapshots(articleId: number): Promise<ContentSnapshot[]> {
  const { data } = await apiClient.get<ContentSnapshot[]>("/admin/revenue/snapshots", {
    params: { article_id: articleId },
  });
  return data;
}