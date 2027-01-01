import { apiClient } from "@/api/client";
import type { Webhook, WebhookLog } from "@/types";

export interface WebhookCreatePayload {
  name: string;
  target_url: string;
  event_type: string;
}

export async function createWebhook(payload: WebhookCreatePayload): Promise<Webhook> {
  const { data } = await apiClient.post<Webhook>("/admin/compliance/webhooks", payload);
  return data;
}

export async function listWebhooks(): Promise<Webhook[]> {
  const { data } = await apiClient.get<Webhook[]>("/admin/compliance/webhooks");
  return data;
}

export async function toggleWebhook(webhookId: number): Promise<Webhook> {
  const { data } = await apiClient.patch<Webhook>(`/admin/compliance/webhooks/${webhookId}/toggle`);
  return data;
}

export async function deleteWebhook(webhookId: number): Promise<void> {
  await apiClient.delete(`/admin/compliance/webhooks/${webhookId}`);
}

export async function testWebhook(webhookId: number): Promise<WebhookLog> {
  const { data } = await apiClient.post<WebhookLog>(`/admin/compliance/webhooks/${webhookId}/test`);
  return data;
}

export async function listWebhookLogs(webhookId: number): Promise<WebhookLog[]> {
  const { data } = await apiClient.get<WebhookLog[]>(`/admin/compliance/webhooks/${webhookId}/logs`);
  return data;
}