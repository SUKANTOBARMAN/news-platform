import { apiClient } from "@/api/client";
import type { AuditLogPage, TrashItem } from "@/types";

export interface AuditFilters {
  q?: string;
  entity_type?: string;
  action?: string;
  actor_id?: number;
  date_from?: string;
  date_to?: string;
  skip?: number;
  limit?: number;
}

export async function listAuditLogs(params: AuditFilters): Promise<AuditLogPage> {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== undefined));
  const { data } = await apiClient.get<AuditLogPage>("/admin/audit/logs", { params: clean });
  return data;
}

export async function listTrash(kind?: string): Promise<TrashItem[]> {
  const { data } = await apiClient.get<TrashItem[]>("/admin/audit/trash", { params: kind ? { kind } : undefined });
  return data;
}

export async function restoreTrash(kind: string, id: number): Promise<void> {
  await apiClient.post(`/admin/audit/trash/${kind}/${id}/restore`);
}

export async function purgeTrash(kind: string, id: number): Promise<void> {
  await apiClient.delete(`/admin/audit/trash/${kind}/${id}`);
}
