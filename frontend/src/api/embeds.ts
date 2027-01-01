import { apiClient } from "@/api/client";

export interface ResolvedEmbed {
  ok: boolean;
  provider: string;
  url: string;
  embedId?: string;
  title?: string;
  author?: string;
  thumbnail?: string;
  /** ok | broken | unchecked | unknown */
  status: string;
  reason?: string;
}

export async function resolveEmbed(url: string): Promise<ResolvedEmbed> {
  const { data } = await apiClient.post<ResolvedEmbed>("/editorial/embeds/resolve", { url });
  return data;
}
