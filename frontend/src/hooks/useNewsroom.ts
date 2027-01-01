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
// ── ডেস্কবোর্ড ──
import {
  addDeskMember, getDeskActivity, getDeskDetail, getDeskPipeline, getDesksOverview, getStaff,
  handoffArticle, removeDeskMember, setDeskCategories, setDeskSla, updateDeskMember,
} from "@/api/newsroom";

export const useDesksOverview = () => useQuery({ queryKey: ["desks-overview"], queryFn: getDesksOverview, refetchInterval: 60_000 });
export const useDeskDetail = (id: number) => useQuery({ queryKey: ["desk-detail", id], queryFn: () => getDeskDetail(id), enabled: !!id });
export const useDeskPipeline = (id: number, p: { holder_id?: number; overdue_only?: boolean }) =>
  useQuery({ queryKey: ["desk-pipeline", id, p], queryFn: () => getDeskPipeline(id, p), enabled: !!id, refetchInterval: 45_000 });
export const useDeskActivity = (id: number) => useQuery({ queryKey: ["desk-activity", id], queryFn: () => getDeskActivity(id), enabled: !!id });
export const useStaff = (q?: string) => useQuery({ queryKey: ["staff", q ?? ""], queryFn: () => getStaff(q), staleTime: 60_000 });

export function useDeskActions(deskId: number) {
  const qc = useQueryClient();
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["desk-detail", deskId] });
    qc.invalidateQueries({ queryKey: ["desk-pipeline", deskId] });
    qc.invalidateQueries({ queryKey: ["desk-activity", deskId] });
    qc.invalidateQueries({ queryKey: ["desks-overview"] });
  };
  return {
    addMember: useMutation({ mutationFn: (v: { user_id: number; role: string }) => addDeskMember(deskId, v.user_id, v.role), onSuccess: refresh }),
    updateMember: useMutation({ mutationFn: (v: { id: number; role: string }) => updateDeskMember(deskId, v.id, v.role), onSuccess: refresh }),
    removeMember: useMutation({ mutationFn: (id: number) => removeDeskMember(deskId, id), onSuccess: refresh }),
    setCategories: useMutation({ mutationFn: (ids: number[]) => setDeskCategories(deskId, ids), onSuccess: refresh }),
    setSla: useMutation({ mutationFn: (p: { review_sla_hours?: number; approve_sla_hours?: number }) => setDeskSla(deskId, p), onSuccess: refresh }),
    handoff: useMutation({ mutationFn: (v: { articleId: number; to: number; note?: string }) => handoffArticle(v.articleId, v.to, v.note), onSuccess: refresh }),
  };
}
