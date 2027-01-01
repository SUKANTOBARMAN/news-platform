import { apiClient } from "@/api/client";
import type { Notification, Poll } from "@/types";

// ── Notifications (ইউজার) ──

export async function listMyNotifications(unreadOnly = false): Promise<Notification[]> {
  const { data } = await apiClient.get<Notification[]>("/user/notifications/", {
    params: { unread_only: unreadOnly },
  });
  return data;
}

export async function markNotificationAsRead(notificationId: number): Promise<Notification> {
  const { data } = await apiClient.post<Notification>(
    `/user/notifications/${notificationId}/read`,
  );
  return data;
}

// ── Polls (পাবলিক রিড) ──

export async function getPoll(pollId: number): Promise<Poll> {
  const { data } = await apiClient.get<Poll>(`/public/marketing/polls/${pollId}`);
  return data;
}

export async function getArticlePoll(articleId: number): Promise<Poll> {
  const { data } = await apiClient.get<Poll>(`/public/marketing/articles/${articleId}/poll`);
  return data;
}

// ── Polls (ভোট -- ইউজার) ──

export async function votePoll(pollId: number, pollOptionId: number): Promise<Poll> {
  const { data } = await apiClient.post<Poll>(`/user/notifications/polls/${pollId}/vote`, {
    poll_option_id: pollOptionId,
  });
  return data;
}

// ── Polls (তৈরি -- অ্যাডমিন) ──

export interface PollCreatePayload {
  question: string;
  article_id?: number;
  options: { option_text: string }[];
}

export async function createPoll(payload: PollCreatePayload): Promise<Poll> {
  const { data } = await apiClient.post<Poll>("/admin/marketing/polls", payload);
  return data;
}

export async function markAllNotificationsRead(): Promise<{ updated: number }> {
  const { data } = await apiClient.post<{ updated: number }>("/user/notifications/read-all");
  return data;
}
