import { apiClient } from "@/api/client";
import type { PuzzleDetail, PuzzleListItem, PuzzleSession } from "@/types";

// ── Public ──

export async function listPuzzles(): Promise<PuzzleListItem[]> {
  const { data } = await apiClient.get<PuzzleListItem[]>("/public/engagement/puzzles");
  return data;
}

export async function getPuzzle(slug: string): Promise<PuzzleDetail> {
  const { data } = await apiClient.get<PuzzleDetail>(`/public/engagement/puzzles/${slug}`);
  return data;
}

// ── User ──

export async function submitPuzzleAnswers(puzzleId: number, answers: number[]): Promise<PuzzleSession> {
  const { data } = await apiClient.post<PuzzleSession>(
    `/user/engagement/puzzles/${puzzleId}/submit`,
    { answers },
  );
  return data;
}

export async function listMyPuzzleSessions(): Promise<PuzzleSession[]> {
  const { data } = await apiClient.get<PuzzleSession[]>("/user/engagement/puzzles/my-sessions");
  return data;
}

// ── Admin ──

export interface PuzzleCreatePayload {
  title: string;
  slug: string;
  questions: { question: string; options: string[]; correct_index: number }[];
  difficulty_level?: string;
  estimated_minutes?: number;
}

export async function createPuzzle(payload: PuzzleCreatePayload): Promise<PuzzleListItem> {
  const { data } = await apiClient.post<PuzzleListItem>("/admin/engagement/puzzles", payload);
  return data;
}