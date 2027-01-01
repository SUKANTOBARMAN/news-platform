import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  type AssignmentBoardParams,
  type WorkspaceArticleParams,
  archiveArticle,
  cancelAssignment,
  createDraftFromAssignment,
  deleteDesk,
  deletePitch,
  duplicateArticle,
  getStatusHistory,
  getWorkspaceSummary,
  listAssignmentBoard,
  listWorkspaceArticles,
  reassignAssignment,
  restoreArticle,
  transitionArticle,
  unpublishArticle,
  updateAssignment,
  updateDesk,
  updatePitch,
  withdrawPitch,
} from "@/api/workspace";

export function useWorkspaceSummary() {
  return useQuery({ queryKey: ["workspace", "summary"], queryFn: getWorkspaceSummary });
}

export function useWorkspaceArticles(params: WorkspaceArticleParams) {
  return useQuery({
    queryKey: ["workspace", "articles", params],
    queryFn: () => listWorkspaceArticles(params),
    placeholderData: (prev) => prev,
  });
}

export function useStatusHistory(articleId: number | undefined) {
  return useQuery({
    queryKey: ["article-history", articleId],
    queryFn: () => getStatusHistory(articleId as number),
    enabled: !!articleId,
  });
}

export function useAssignmentBoard(params: AssignmentBoardParams) {
  return useQuery({
    queryKey: ["workspace", "assignment-board", params],
    queryFn: () => listAssignmentBoard(params),
    placeholderData: (prev) => prev,
  });
}

/** সব ওয়ার্কস্পেস/আর্টিকেল সম্পর্কিত কুয়েরি রিফ্রেশ করার হেল্পার */
function useRefresh() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["workspace"] });
    qc.invalidateQueries({ queryKey: ["article-history"] });
    qc.invalidateQueries({ queryKey: ["editorialArticlesList"] });
    qc.invalidateQueries({ queryKey: ["editorialArticle"] });
    qc.invalidateQueries({ queryKey: ["myAssignments"] });
    qc.invalidateQueries({ queryKey: ["desks"] });
    qc.invalidateQueries({ queryKey: ["pitches"] });
  };
}

export function useWorkspaceActions() {
  const refresh = useRefresh();
  const opts = { onSuccess: refresh };
  return {
    transition: useMutation({ mutationFn: (v: { id: number; to: string; note?: string }) => transitionArticle(v.id, v.to, v.note), ...opts }),
    unpublish: useMutation({ mutationFn: (v: { id: number; note: string }) => unpublishArticle(v.id, v.note), ...opts }),
    restore: useMutation({ mutationFn: (id: number) => restoreArticle(id), ...opts }),
    archive: useMutation({ mutationFn: (id: number) => archiveArticle(id), ...opts }),
    duplicate: useMutation({ mutationFn: (id: number) => duplicateArticle(id), ...opts }),
    updateAssignment: useMutation({ mutationFn: (v: { id: number; payload: Parameters<typeof updateAssignment>[1] }) => updateAssignment(v.id, v.payload), ...opts }),
    reassign: useMutation({ mutationFn: (v: { id: number; to: number; note?: string }) => reassignAssignment(v.id, v.to, v.note), ...opts }),
    cancelAssignment: useMutation({ mutationFn: (id: number) => cancelAssignment(id), ...opts }),
    createDraft: useMutation({ mutationFn: (v: { id: number; categoryId: number; headline?: string }) => createDraftFromAssignment(v.id, v.categoryId, v.headline), ...opts }),
    updateDesk: useMutation({ mutationFn: (v: { id: number; payload: { name?: string; is_active?: boolean } }) => updateDesk(v.id, v.payload), ...opts }),
    deleteDesk: useMutation({ mutationFn: (id: number) => deleteDesk(id), ...opts }),
    updatePitch: useMutation({ mutationFn: (v: { id: number; payload: Parameters<typeof updatePitch>[1] }) => updatePitch(v.id, v.payload), ...opts }),
    withdrawPitch: useMutation({ mutationFn: (id: number) => withdrawPitch(id), ...opts }),
    deletePitch: useMutation({ mutationFn: (id: number) => deletePitch(id), ...opts }),
  };
}
