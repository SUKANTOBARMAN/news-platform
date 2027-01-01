import { apiClient } from "@/api/client";
import type {
  Article,
  Assignment,
  PagedArticles,
  PagedAssignments,
  StatusHistoryEntry,
  WorkspaceSummary,
} from "@/types";

const E = "/editorial";

export async function getWorkspaceSummary(): Promise<WorkspaceSummary> {
  return (await apiClient.get<WorkspaceSummary>(`${E}/workspace/summary`)).data;
}

export interface WorkspaceArticleParams {
  scope?: "mine" | "all";
  status_filter?: string;
  q?: string;
  sort?: "updated" | "newest" | "views" | "published";
  assigned_to_me?: boolean;
  skip?: number;
  limit?: number;
}

export async function listWorkspaceArticles(params: WorkspaceArticleParams): Promise<PagedArticles> {
  return (await apiClient.get<PagedArticles>(`${E}/workspace/articles`, { params })).data;
}

export async function getStatusHistory(articleId: number): Promise<StatusHistoryEntry[]> {
  return (await apiClient.get<StatusHistoryEntry[]>(`${E}/articles/${articleId}/history`)).data;
}

export async function transitionArticle(articleId: number, newStatus: string, note?: string): Promise<Article> {
  return (await apiClient.post<Article>(`${E}/articles/${articleId}/transition`, null, { params: { new_status: newStatus, note } })).data;
}

export async function unpublishArticle(articleId: number, note: string): Promise<Article> {
  return (await apiClient.post<Article>(`${E}/articles/${articleId}/unpublish`, { note })).data;
}

export async function restoreArticle(articleId: number): Promise<Article> {
  return (await apiClient.post<Article>(`${E}/articles/${articleId}/restore`)).data;
}

export async function archiveArticle(articleId: number): Promise<void> {
  await apiClient.delete(`${E}/articles/${articleId}`);
}

export async function duplicateArticle(articleId: number): Promise<Article> {
  return (await apiClient.post<Article>(`${E}/articles/${articleId}/duplicate`)).data;
}

// ── অ্যাসাইনমেন্ট বোর্ড ──
export interface AssignmentBoardParams {
  status_filter?: string;
  assigned_to?: number;
  desk_id?: number;
  overdue?: boolean;
  skip?: number;
  limit?: number;
}

const N = `${E}/newsroom`;

export async function listAssignmentBoard(params: AssignmentBoardParams): Promise<PagedAssignments> {
  return (await apiClient.get<PagedAssignments>(`${N}/assignments`, { params })).data;
}

export async function updateAssignment(id: number, payload: { story_brief?: string; deadline?: string; priority?: string; desk_id?: number }): Promise<Assignment> {
  return (await apiClient.patch<Assignment>(`${N}/assignments/${id}`, payload)).data;
}

export async function reassignAssignment(id: number, assignedTo: number, note?: string): Promise<Assignment> {
  return (await apiClient.post<Assignment>(`${N}/assignments/${id}/reassign`, { assigned_to: assignedTo, note })).data;
}

export async function cancelAssignment(id: number): Promise<Assignment> {
  return (await apiClient.post<Assignment>(`${N}/assignments/${id}/cancel`)).data;
}

export async function createDraftFromAssignment(id: number, primaryCategoryId: number, headline?: string): Promise<Article> {
  return (await apiClient.post<Article>(`${N}/assignments/${id}/create-draft`, { primary_category_id: primaryCategoryId, headline })).data;
}

// ── ডেস্ক / পিচ ──
export async function updateDesk(id: number, payload: { name?: string; is_active?: boolean }) {
  return (await apiClient.patch(`${N}/desks/${id}`, payload)).data;
}
export async function deleteDesk(id: number): Promise<void> {
  await apiClient.delete(`${N}/desks/${id}`);
}
export async function updatePitch(id: number, payload: { headline_draft?: string; pitch_text?: string; desk_id?: number }) {
  return (await apiClient.patch(`${N}/pitches/${id}`, payload)).data;
}
export async function withdrawPitch(id: number) {
  return (await apiClient.post(`${N}/pitches/${id}/withdraw`)).data;
}
export async function deletePitch(id: number): Promise<void> {
  await apiClient.delete(`${N}/pitches/${id}`);
}
