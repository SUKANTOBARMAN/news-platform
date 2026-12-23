import { apiClient } from "@/api/client";
import type { FeatureFlag } from "@/types";

// ── Public (enabled ফ্ল্যাগ দেখা, ফ্রন্টএন্ড বুট-টাইমে ব্যবহারের জন্য) ──

export async function listEnabledFlags(): Promise<FeatureFlag[]> {
  const { data } = await apiClient.get<FeatureFlag[]>("/public/feature-flags/");
  return data;
}

// ── Admin ──

export interface FlagCreatePayload {
  name: string;
  description?: string;
  is_enabled?: boolean;
  rollout_percentage?: number;
}

export async function createFlag(payload: FlagCreatePayload): Promise<FeatureFlag> {
  const { data } = await apiClient.post<FeatureFlag>("/admin/experiments/flags", payload);
  return data;
}

export async function listAllFlags(): Promise<FeatureFlag[]> {
  const { data } = await apiClient.get<FeatureFlag[]>("/admin/experiments/flags");
  return data;
}

export async function updateFlag(
  flagId: number,
  payload: { is_enabled?: boolean; rollout_percentage?: number; description?: string },
): Promise<FeatureFlag> {
  const { data } = await apiClient.patch<FeatureFlag>(`/admin/experiments/flags/${flagId}`, payload);
  return data;
}