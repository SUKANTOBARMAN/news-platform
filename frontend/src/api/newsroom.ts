import { apiClient } from "@/api/client";
import type { Assignment, Desk, Pitch } from "@/types";

// ── Desks ──

export async function createDesk(name: string, slug: string): Promise<Desk> {
  const { data } = await apiClient.post<Desk>("/editorial/newsroom/desks", { name, slug });
  return data;
}

export async function listDesks(): Promise<Desk[]> {
  const { data } = await apiClient.get<Desk[]>("/editorial/newsroom/desks");
  return data;
}

// ── Story Pitches ──

export async function createPitch(
  deskId: number,
  headlineDraft: string,
  pitchText: string,
): Promise<Pitch> {
  const { data } = await apiClient.post<Pitch>("/editorial/newsroom/pitches", {
    desk_id: deskId,
    headline_draft: headlineDraft,
    pitch_text: pitchText,
  });
  return data;
}

export async function listPitches(statusFilter?: string): Promise<Pitch[]> {
  const { data } = await apiClient.get<Pitch[]>("/editorial/newsroom/pitches", {
    params: statusFilter ? { status_filter: statusFilter } : undefined,
  });
  return data;
}

export async function reviewPitch(
  pitchId: number,
  status: "approved" | "rejected",
  feedback?: string,
): Promise<Pitch> {
  const { data } = await apiClient.post<Pitch>(`/editorial/newsroom/pitches/${pitchId}/review`, {
    status,
    feedback,
  });
  return data;
}

// ── Assignments ──

export async function createAssignment(payload: {
  desk_id: number;
  assigned_to: number;
  story_brief: string;
  deadline: string;
  priority?: string;
  pitch_id?: number;
}): Promise<Assignment> {
  const { data } = await apiClient.post<Assignment>("/editorial/newsroom/assignments", payload);
  return data;
}

export async function listMyAssignments(): Promise<Assignment[]> {
  const { data } = await apiClient.get<Assignment[]>("/editorial/newsroom/assignments/my");
  return data;
}

export async function completeAssignment(assignmentId: number): Promise<Assignment> {
  const { data } = await apiClient.post<Assignment>(
    `/editorial/newsroom/assignments/${assignmentId}/complete`,
  );
  return data;
}
// ── ডেস্কবোর্ড ──
export interface TrailStep { key: string; label: string; state: "done" | "current" | "todo" }
export interface DeskCard {
  id: number; headline: string; slug: string; status: string; desk_id: number | null; desk_name: string | null;
  holder_id: number | null; holder_name: string | null; holder_role: string | null; holder_since: string | null;
  overdue: boolean; returned_note: string | null; trail: TrailStep[];
  scheduled_at?: string | null; published_at?: string | null; assigned_editor_id?: number | null; is_breaking: boolean;
}
export interface DeskOverview {
  id: number; name: string; slug: string; head: { id: number; name: string } | null; member_count: number;
  counts: Record<string, number>; overdue: number; oldest_waiting_hours: number; review_sla_hours: number; approve_sla_hours: number;
}
export interface DeskMember { id: number; user_id: number; name: string | null; email: string | null; role: string; holding: number }
export interface DeskDetail {
  id: number; name: string; slug: string; is_active: boolean; review_sla_hours: number; approve_sla_hours: number;
  members: DeskMember[]; categories: { id: number; name: string }[]; can_manage: boolean;
}
export interface DeskPipeline { columns: Record<string, DeskCard[]>; totals: Record<string, number>; limit: number }
export interface DeskActivityItem { id: number; article_id: number; headline: string; from_status: string | null; to_status: string; by: string; note: string | null; at: string }
export interface StaffUser { id: number; name: string; email: string | null; can_review: boolean }

const NR = "/editorial/newsroom";
export const getDesksOverview = async () => (await apiClient.get<DeskOverview[]>(`${NR}/desks/overview`)).data;
export const getDeskDetail = async (id: number) => (await apiClient.get<DeskDetail>(`${NR}/desks/${id}/detail`)).data;
export const getDeskPipeline = async (id: number, p: { holder_id?: number; overdue_only?: boolean }) =>
  (await apiClient.get<DeskPipeline>(`${NR}/desks/${id}/pipeline`, { params: p })).data;
export const getDeskActivity = async (id: number) => (await apiClient.get<DeskActivityItem[]>(`${NR}/desks/${id}/activity`)).data;
export const getStaff = async (q?: string) => (await apiClient.get<StaffUser[]>(`${NR}/staff`, { params: { q } })).data;
export const addDeskMember = async (id: number, user_id: number, role: string) => (await apiClient.post(`${NR}/desks/${id}/members`, { user_id, role })).data;
export const updateDeskMember = async (id: number, memberId: number, role: string) => (await apiClient.patch(`${NR}/desks/${id}/members/${memberId}`, { role })).data;
export const removeDeskMember = async (id: number, memberId: number) => { await apiClient.delete(`${NR}/desks/${id}/members/${memberId}`); };
export const setDeskCategories = async (id: number, category_ids: number[]) => (await apiClient.put(`${NR}/desks/${id}/categories`, { category_ids })).data;
export const setDeskSla = async (id: number, p: { review_sla_hours?: number; approve_sla_hours?: number }) => (await apiClient.put(`${NR}/desks/${id}/sla`, p)).data;
export const handoffArticle = async (articleId: number, to_user_id: number, note?: string) =>
  (await apiClient.post(`/editorial/articles/${articleId}/handoff`, { to_user_id, note })).data;
