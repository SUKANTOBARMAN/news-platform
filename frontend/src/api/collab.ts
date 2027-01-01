import { apiClient } from "@/api/client";

export interface CollabAccess {
  enabled: boolean;
  epoch?: string | null;
  can_write: boolean;
  max_writers: number;
  user: { id: number; name: string; color: string };
}

export async function getCollabAccess(articleId: number): Promise<CollabAccess> {
  const { data } = await apiClient.get<CollabAccess>(`/editorial/articles/${articleId}/collab-access`);
  return data;
}
