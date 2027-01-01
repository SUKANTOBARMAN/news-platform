import { isNetworkError, loadSnapshot, saveSnapshot } from "@/lib/offline";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { getSeoMetadata, upsertSeoMetadata } from "@/api/compliance";

import {
  addBlock,
  createArticle,
  deleteBlock,
  getArticleEditorial,
  publishArticle,
  setArticleTags,
} from "@/api/articles";
import type { ArticleBlockCreatePayload, ArticleCreatePayload } from "@/types";
import { listEditorialArticles } from "@/api/articles";

export function useEditorialArticle(articleId: number) {
  return useQuery({
    queryKey: ["editorialArticle", articleId],
    queryFn: async () => {
      try {
        const a = await getArticleEditorial(articleId);
        saveSnapshot("article", articleId, a);
        return a;
      } catch (e) {
        // অফলাইনে এই ডিভাইসের শেষ কপি দিয়ে চালু রাখা
        const snap = isNetworkError(e) ? loadSnapshot<Awaited<ReturnType<typeof getArticleEditorial>>>("article", articleId) : null;
        if (snap) return snap;
        throw e;
      }
    },
    enabled: !!articleId,
    networkMode: "always",
    retry: (n, e) => !isNetworkError(e) && n < 2,
  });
}

export function useEditorialArticlesList(statusFilter?: string) {
  return useQuery({
    queryKey: ["editorialArticlesList", statusFilter],
    queryFn: () => listEditorialArticles(statusFilter),
  });
}

export function useCreateArticle() {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (payload: ArticleCreatePayload) => createArticle(payload),
    onSuccess: (article) => {
      navigate(`/editorial/articles/${article.id}`);
    },
  });
}

export function useAddBlock(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ArticleBlockCreatePayload) => addBlock(articleId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["editorialArticle", articleId] });
    },
  });
}

export function useDeleteBlock(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (blockId: number) => deleteBlock(articleId, blockId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["editorialArticle", articleId] });
    },
  });
}

export function usePublishArticle(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => publishArticle(articleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["editorialArticle", articleId] });
    },
  });
}

export function useSetTags(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tagIds: number[]) => setArticleTags(articleId, tagIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["editorialArticle", articleId] });
    },
  });
}


import { createEmbargo, linkTranslation, listTranslations } from "@/api/articles";

export function useTranslations(articleId: number) {
  return useQuery({
    queryKey: ["translations", articleId],
    queryFn: () => listTranslations(articleId),
    enabled: !!articleId,
  });
}

export function useLinkTranslation(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ translatedArticleId, locale }: { translatedArticleId: number; locale: string }) =>
      linkTranslation(articleId, translatedArticleId, locale),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["translations", articleId] });
    },
  });
}

export function useCreateEmbargo(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ embargoUntil, reason }: { embargoUntil: string; reason?: string }) =>
      createEmbargo(articleId, embargoUntil, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["editorialArticle", articleId] });
    },
  });
}




export function useSeoMetadata(articleId: number) {
  return useQuery({
    queryKey: ["seoMetadata", articleId],
    queryFn: () => getSeoMetadata(articleId),
    enabled: !!articleId,
    retry: false,
  });
}

export function useUpsertSeoMetadata(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      meta_title?: string;
      meta_description?: string;
      canonical_url?: string;
      google_news_standout?: boolean;
    }) => upsertSeoMetadata(articleId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seoMetadata", articleId] });
    },
  });
}


import {
  addRelatedArticle,
  listRelatedArticles,
  removeRelatedArticle,
  updateArticleMeta,
  type ArticleUpdatePayload,
} from "@/api/articles";

/**
 * ডিবাউন্সড অটো-সেভ প্যাটার্ন -- হেডলাইন/এক্সসার্প্ট/লোকেশন ইত্যাদি প্রতিটা
 * কিস্ট্রোকে API কল না করে, টাইপ করা থামার পরই সেভ হয় (useDebouncedCallback
 * ব্যবহার করে, RTE-তে যেভাবে autosave করা হয়েছিল ঠিক একই প্যাটার্ন)।
 */
export function useUpdateArticleMeta(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ArticleUpdatePayload) => updateArticleMeta(articleId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["editorialArticle", articleId] });
    },
  });
}

export function useRelatedArticles(articleId: number) {
  return useQuery({
    queryKey: ["relatedArticles", articleId],
    queryFn: () => listRelatedArticles(articleId),
    enabled: !!articleId,
  });
}

export function useAddRelatedArticle(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (relatedArticleId: number) => addRelatedArticle(articleId, relatedArticleId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["relatedArticles", articleId] }),
  });
}

export function useRemoveRelatedArticle(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (relatedId: number) => removeRelatedArticle(articleId, relatedId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["relatedArticles", articleId] }),
  });
}

import {
  createRevisionSnapshot,
  getRevision,
  listRevisions,
  rollbackToRevision,
} from "@/api/articles";

export function useRevisions(articleId: number) {
  return useQuery({
    queryKey: ["revisions", articleId],
    queryFn: () => listRevisions(articleId),
    enabled: !!articleId,
  });
}

export function useRevisionDetail(articleId: number, revisionId: number | null) {
  return useQuery({
    queryKey: ["revision", articleId, revisionId],
    queryFn: () => getRevision(articleId, revisionId as number),
    enabled: !!articleId && !!revisionId,
  });
}

export function useCreateRevisionSnapshot(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason?: string) => createRevisionSnapshot(articleId, reason),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["revisions", articleId] }),
  });
}

export function useRollbackToRevision(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (revisionId: number) => rollbackToRevision(articleId, revisionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["editorialArticle", articleId] });
      queryClient.invalidateQueries({ queryKey: ["revisions", articleId] });
    },
  });
}