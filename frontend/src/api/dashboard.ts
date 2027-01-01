import { apiClient } from "@/api/client";

export interface DashboardQueueItem {
  id: number;
  headline: string;
  byline: string | null;
  status: string;
  created_at: string;
}

export interface DashboardActivityItem {
  id: number;
  action: string;
  entity_type: string;
  entity_id: number;
  created_at: string;
}

export interface DashboardSummary {
  readers_today: number;
  published_today: number;
  in_review: number;
  new_subscribers_7d: number;
  new_users_7d: number;
  queue: DashboardQueueItem[];
  activity: DashboardActivityItem[];
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const { data } = await apiClient.get<DashboardSummary>("/admin/dashboard/summary");
  return data;
}
