import { apiClient } from "@/api/client";
import type {
  Article,
  ArticleBlockCreatePayload,
  ArticleCreatePayload,
  ArticleListItem,
  RelatedArticle,
  Comment,
  Translation,
  Embargo,
  RevisionDetail, RevisionListItem
} from "@/types";

// ── Public (পাঠক) ──


export async function getArticleBySlug(slug: string): Promise<Article> {
  const { data } = await apiClient.get<Article>(`/public/articles/${slug}`);
  return data;
}

export async function listComments(slug: string): Promise<Comment[]> {
  const { data } = await apiClient.get<Comment[]>(`/public/articles/${slug}/comments`);
  return data;
}

// ── Editorial (সাংবাদিক/এডিটর) ──

export async function createArticle(payload: ArticleCreatePayload): Promise<Article> {
  const { data } = await apiClient.post<Article>("/editorial/articles/", payload);
  return data;
}

export async function getArticleEditorial(articleId: number): Promise<Article> {
  const { data } = await apiClient.get<Article>(`/editorial/articles/${articleId}`);
  return data;
}

export async function publishArticle(articleId: number): Promise<Article> {
  const { data } = await apiClient.post<Article>(`/editorial/articles/${articleId}/publish`);
  return data;
}

export async function addBlock(
  articleId: number,
  payload: ArticleBlockCreatePayload,
): Promise<Article> {
  const { data } = await apiClient.post(`/editorial/articles/${articleId}/blocks`, payload);
  return data;
}

export async function deleteBlock(articleId: number, blockId: number): Promise<void> {
  await apiClient.delete(`/editorial/articles/${articleId}/blocks/${blockId}`);
}

export async function setArticleTags(articleId: number, tagIds: number[]): Promise<Article> {
  const { data } = await apiClient.put<Article>(`/editorial/articles/${articleId}/tags`, {
    tag_ids: tagIds,
  });
  return data;
}


export async function linkTranslation(
  articleId: number,
  translatedArticleId: number,
  locale: string,
): Promise<Translation> {
  const { data } = await apiClient.post<Translation>(
    `/editorial/articles/${articleId}/translations`,
    { translated_article_id: translatedArticleId, locale },
  );
  return data;
}

export async function listTranslations(articleId: number): Promise<Translation[]> {
  const { data } = await apiClient.get<Translation[]>(
    `/editorial/articles/${articleId}/translations`,
  );
  return data;
}

export async function createEmbargo(
  articleId: number,
  embargoUntil: string,
  reason?: string,
): Promise<Embargo> {
  const { data } = await apiClient.post<Embargo>(`/editorial/articles/${articleId}/embargo`, {
    embargo_until: embargoUntil,
    reason,
  });
  return data;
}

export async function liftEmbargo(articleId: number, embargoId: number): Promise<Embargo> {
  const { data } = await apiClient.post<Embargo>(
    `/editorial/articles/${articleId}/embargo/${embargoId}/lift`,
  );
  return data;
}

export interface ArticleUpdatePayload {
  headline?: string;
  sub_headline?: string;
  kicker?: string;
  excerpt?: string;
  location?: string;
  custom_byline?: string;
  is_paywalled?: boolean;
  is_breaking?: boolean;
  is_developing_story?: boolean;
  rich_content?: Record<string, unknown>;
  institution_id?: number | null;
}

export async function updateArticleMeta(articleId: number, payload: ArticleUpdatePayload): Promise<Article> {
  const { data } = await apiClient.patch<Article>(`/editorial/articles/${articleId}`, payload);
  return data;
}

export async function addRelatedArticle(articleId: number, relatedArticleId: number): Promise<RelatedArticle> {
  const { data } = await apiClient.post<RelatedArticle>(`/editorial/articles/${articleId}/related`, {
    related_article_id: relatedArticleId,
  });
  return data;
}

export async function listRelatedArticles(articleId: number): Promise<RelatedArticle[]> {
  const { data } = await apiClient.get<RelatedArticle[]>(`/editorial/articles/${articleId}/related`);
  return data;
}

export async function removeRelatedArticle(articleId: number, relatedId: number): Promise<void> {
  await apiClient.delete(`/editorial/articles/${articleId}/related/${relatedId}`);
}

export interface LockStatus {
  locked: boolean;
  locked_by_user_id?: number;
  locked_by_name?: string;
  expires_at?: string;
}

export async function getLockStatus(articleId: number): Promise<LockStatus> {
  const { data } = await apiClient.get<LockStatus>(`/editorial/articles/${articleId}/lock`);
  return data;
}

export async function acquireLock(articleId: number): Promise<void> {
  await apiClient.post(`/editorial/articles/${articleId}/lock`);
}

export async function releaseLock(articleId: number): Promise<void> {
  await apiClient.delete(`/editorial/articles/${articleId}/lock`);
}

export async function removeAuthor(articleId: number, userId: number): Promise<void> {
  await apiClient.delete(`/editorial/articles/${articleId}/authors/${userId}`);
}


export async function createRevisionSnapshot(
  articleId: number,
  revisionReason?: string,
): Promise<RevisionListItem> {
  const { data } = await apiClient.post<RevisionListItem>(`/editorial/articles/${articleId}/revisions`, {
    revision_reason: revisionReason,
  });
  return data;
}

export async function listRevisions(articleId: number): Promise<RevisionListItem[]> {
  const { data } = await apiClient.get<RevisionListItem[]>(`/editorial/articles/${articleId}/revisions`);
  return data;
}

export async function getRevision(articleId: number, revisionId: number): Promise<RevisionDetail> {
  const { data } = await apiClient.get<RevisionDetail>(
    `/editorial/articles/${articleId}/revisions/${revisionId}`,
  );
  return data;
}

export async function rollbackToRevision(articleId: number, revisionId: number): Promise<Article> {
  const { data } = await apiClient.post<Article>(
    `/editorial/articles/${articleId}/revisions/${revisionId}/rollback`,
  );
  return data;
}


export interface EditorialCommentThread {
  id: number;
  comment_key: string;
  author_id: number;
  body: string;
  is_resolved: boolean;
  created_at: string;
}

export async function addEditorialComment(
  articleId: number,
  commentKey: string,
  body: string,
): Promise<EditorialCommentThread> {
  const { data } = await apiClient.post<EditorialCommentThread>(`/editorial/articles/${articleId}/comments`, {
    comment_key: commentKey,
    body,
  });
  return data;
}

export async function listEditorialComments(articleId: number): Promise<EditorialCommentThread[]> {
  const { data } = await apiClient.get<EditorialCommentThread[]>(`/editorial/articles/${articleId}/comments`);
  return data;
}

export async function resolveEditorialCommentThread(articleId: number, commentKey: string): Promise<void> {
  await apiClient.post(`/editorial/articles/${articleId}/comments/${commentKey}/resolve`);
}


export async function listTrendingArticles(limit = 5): Promise<ArticleListItem[]> {
  const { data } = await apiClient.get<ArticleListItem[]>("/public/articles/trending", {
    params: { limit },
  });
  return data;
}

export async function listEditorialArticles(statusFilter?: string): Promise<ArticleListItem[]> {
  const { data } = await apiClient.get<ArticleListItem[]>("/editorial/articles/", {
    params: statusFilter ? { status_filter: statusFilter } : undefined,
  });
  return data;
}

export async function listArticles(params?: {
  category_slug?: string;
  institution_slug?: string;
  skip?: number;
  limit?: number;
  institution_type_id?: number;
}): Promise<ArticleListItem[]> {
  const { data } = await apiClient.get<ArticleListItem[]>("/public/articles/", { params });
  return data;
}