import { apiClient } from "@/api/client";
import type { SupportTicket, TicketReply } from "@/types";

// ── User ──

export async function createTicket(
  subject: string,
  issueType: string,
  priority = "normal",
): Promise<SupportTicket> {
  const { data } = await apiClient.post<SupportTicket>("/user/compliance/tickets", {
    subject,
    issue_type: issueType,
    priority,
  });
  return data;
}

export async function listMyTickets(): Promise<SupportTicket[]> {
  const { data } = await apiClient.get<SupportTicket[]>("/user/compliance/tickets");
  return data;
}

export async function replyToTicket(ticketId: number, message: string): Promise<TicketReply> {
  const { data } = await apiClient.post<TicketReply>(
    `/user/compliance/tickets/${ticketId}/replies`,
    { message },
  );
  return data;
}

export async function recordConsent(consentType: string, isGranted: boolean): Promise<void> {
  await apiClient.post("/user/compliance/consents", {
    consent_type: consentType,
    is_granted: isGranted,
  });
}

// ── Admin ──

export async function listAllTickets(statusFilter?: string): Promise<SupportTicket[]> {
  const { data } = await apiClient.get<SupportTicket[]>("/admin/compliance/tickets", {
    params: statusFilter ? { status_filter: statusFilter } : undefined,
  });
  return data;
}

export async function adminReplyToTicket(
  ticketId: number,
  message: string,
  isInternalNote = false,
): Promise<TicketReply> {
  const { data } = await apiClient.post<TicketReply>(`/admin/compliance/tickets/${ticketId}/reply`, {
    message,
    is_internal_note: isInternalNote,
  });
  return data;
}

export async function resolveTicket(ticketId: number): Promise<SupportTicket> {
  const { data } = await apiClient.post<SupportTicket>(
    `/admin/compliance/tickets/${ticketId}/resolve`,
  );
  return data;
}

import type { ActivityLogEntry, DataExport, DeletionRequest, SeoMetadata } from "@/types";

// ── User: GDPR ──

export async function requestDeletion(reason?: string): Promise<DeletionRequest> {
  const { data } = await apiClient.post<DeletionRequest>("/user/compliance/deletion-request", {
    reason,
  });
  return data;
}

export async function getMyDeletionRequest(): Promise<DeletionRequest> {
  const { data } = await apiClient.get<DeletionRequest>("/user/compliance/deletion-request");
  return data;
}

export async function requestDataExport(): Promise<DataExport> {
  const { data } = await apiClient.post<DataExport>("/user/compliance/data-export");
  return data;
}

export async function listMyDataExports(): Promise<DataExport[]> {
  const { data } = await apiClient.get<DataExport[]>("/user/compliance/data-export");
  return data;
}

// ── Admin: GDPR ──

export async function listDeletionRequests(statusFilter?: string): Promise<DeletionRequest[]> {
  const { data } = await apiClient.get<DeletionRequest[]>("/admin/compliance/deletion-requests", {
    params: statusFilter ? { status_filter: statusFilter } : undefined,
  });
  return data;
}

export async function processDeletionRequest(requestId: number): Promise<DeletionRequest> {
  const { data } = await apiClient.post<DeletionRequest>(
    `/admin/compliance/deletion-requests/${requestId}/process`,
  );
  return data;
}

export async function listAllDataExports(): Promise<DataExport[]> {
  const { data } = await apiClient.get<DataExport[]>("/admin/compliance/data-exports");
  return data;
}

export async function generateDataExport(exportId: number): Promise<DataExport> {
  const { data } = await apiClient.post<DataExport>(
    `/admin/compliance/data-exports/${exportId}/generate`,
  );
  return data;
}

// ── Admin: Activity Log ──

export async function listActivityLogs(params?: {
  entity_type?: string;
  action?: string;
}): Promise<ActivityLogEntry[]> {
  const { data } = await apiClient.get<ActivityLogEntry[]>("/admin/compliance/activity-logs", {
    params,
  });
  return data;
}

// ── Editorial: SEO ──

export async function upsertSeoMetadata(
  articleId: number,
  payload: { meta_title?: string; meta_description?: string; canonical_url?: string; google_news_standout?: boolean },
): Promise<SeoMetadata> {
  const { data } = await apiClient.put<SeoMetadata>(`/editorial/articles/${articleId}/seo`, payload);
  return data;
}

export async function getSeoMetadata(articleId: number): Promise<SeoMetadata> {
  const { data } = await apiClient.get<SeoMetadata>(`/editorial/articles/${articleId}/seo`);
  return data;
}