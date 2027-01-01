import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createPuzzle,
  getPuzzle,
  listMyPuzzleSessions,
  listPuzzles,
  submitPuzzleAnswers,
  type PuzzleCreatePayload,
} from "@/api/puzzles";

export function usePuzzles() {
  return useQuery({ queryKey: ["puzzles"], queryFn: listPuzzles });
}

export function usePuzzle(slug: string) {
  return useQuery({
    queryKey: ["puzzle", slug],
    queryFn: () => getPuzzle(slug),
    enabled: !!slug,
  });
}

export function useSubmitPuzzle(puzzleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (answers: number[]) => submitPuzzleAnswers(puzzleId, answers),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myPuzzleSessions"] });
    },
  });
}

export function useMyPuzzleSessions() {
  const token = localStorage.getItem("access_token");
  return useQuery({
    queryKey: ["myPuzzleSessions"],
    queryFn: listMyPuzzleSessions,
    enabled: !!token,
  });
}

export function useCreatePuzzle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: PuzzleCreatePayload) => createPuzzle(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["puzzles"] });
    },
  });
}