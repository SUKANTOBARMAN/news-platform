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