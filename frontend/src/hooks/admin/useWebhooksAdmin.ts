import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createWebhook,
  deleteWebhook,
  listWebhookLogs,
  listWebhooks,
  testWebhook,
  toggleWebhook,
  type WebhookCreatePayload,
} from "@/api/webhooks";

export function useWebhooks() {
  return useQuery({ queryKey: ["admin", "webhooks"], queryFn: listWebhooks });
}

export function useCreateWebhook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: WebhookCreatePayload) => createWebhook(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "webhooks"] });
    },
  });
}

export function useToggleWebhook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (webhookId: number) => toggleWebhook(webhookId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "webhooks"] });
    },
  });
}

export function useDeleteWebhook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (webhookId: number) => deleteWebhook(webhookId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "webhooks"] });
    },
  });
}

export function useTestWebhook(webhookId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => testWebhook(webhookId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "webhookLogs", webhookId] });
    },
  });
}

export function useWebhookLogs(webhookId: number) {
  return useQuery({
    queryKey: ["admin", "webhookLogs", webhookId],
    queryFn: () => listWebhookLogs(webhookId),
    enabled: !!webhookId,
  });
}