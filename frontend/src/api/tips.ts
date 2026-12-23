import { apiClient } from "@/api/client";
import type { TipAdmin } from "@/types";

// ── Public (অ্যানোনিমাস) ──

export async function submitTip(message: string, category: string): Promise<{ anonymous_tracking_code: string }> {
  const { data } = await apiClient.post<{ anonymous_tracking_code: string }>(
    "/public/compliance/tips",
    { message, category },
  );
  return data;
}

export async function checkTipStatus(
  trackingCode: string,
): Promise<{ status: string; category: string }> {
  const { data } = await apiClient.get<{ status: string; category: string }>(
    `/public/compliance/tips/${trackingCode}/status`,
  );
  return data;
}

// ── Admin ──

export async function listTips(statusFilter?: string): Promise<TipAdmin[]> {
  const { data } = await apiClient.get<TipAdmin[]>("/admin/compliance/tips", {
    params: statusFilter ? { status_filter: statusFilter } : undefined,
  });
  return data;
}

export async function updateTipStatus(tipId: number, status: string): Promise<TipAdmin> {
  const { data } = await apiClient.patch<TipAdmin>(`/admin/compliance/tips/${tipId}`, { status });
  return data;
}