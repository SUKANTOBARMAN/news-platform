import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  completeAssignment,
  createAssignment,
  createDesk,
  createPitch,
  listDesks,
  listMyAssignments,
  listPitches,
  reviewPitch,
} from "@/api/newsroom";

// ── Desks ──

export function useDesks() {
  return useQuery({
    queryKey: ["desks"],
    queryFn: listDesks,
  });
}

export function useCreateDesk() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ name, slug }: { name: string; slug: string }) => createDesk(name, slug),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["desks"] });
    },
  });
}

// ── Pitches ──

export function usePitches(statusFilter?: string) {
  return useQuery({
    queryKey: ["pitches", statusFilter],
    queryFn: () => listPitches(statusFilter),
  });
}

export function useCreatePitch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      deskId,
      headlineDraft,
      pitchText,
    }: {
      deskId: number;
      headlineDraft: string;
      pitchText: string;
    }) => createPitch(deskId, headlineDraft, pitchText),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pitches"] });
    },
  });
}

export function useReviewPitch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      pitchId,
      status,
      feedback,
    }: {
      pitchId: number;
      status: "approved" | "rejected";
      feedback?: string;
    }) => reviewPitch(pitchId, status, feedback),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pitches"] });
    },
  });
}

// ── Assignments ──

export function useMyAssignments() {
  const token = localStorage.getItem("access_token");
  return useQuery({
    queryKey: ["myAssignments"],
    queryFn: listMyAssignments,
    enabled: !!token,
  });
}

export function useCreateAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAssignment,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myAssignments"] });
      queryClient.invalidateQueries({ queryKey: ["pitches"] });
    },
  });
}

export function useCompleteAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (assignmentId: number) => completeAssignment(assignmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myAssignments"] });
    },
  });
}