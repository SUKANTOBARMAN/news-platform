import { apiClient } from "@/api/client";
import type { Bookmark, Comment, ReactionType, Following } from "@/types";

export async function createComment(
  articleId: number,
  body: string,
  parentId?: number,
): Promise<Comment> {
  const { data } = await apiClient.post<Comment>("/user/engagement/comments", {
    article_id: articleId,
    body,
    parent_id: parentId,
  });
  return data;
}

export async function deleteComment(commentId: number): Promise<void> {
  await apiClient.delete(`/user/engagement/comments/${commentId}`);
}

export async function addReaction(
  articleId: number,
  reactionType: ReactionType,
): Promise<{ created?: boolean; updated?: boolean }> {
  const { data } = await apiClient.post(`/user/engagement/articles/${articleId}/reactions`, {
    reaction_type: reactionType,
  });
  return data;
}

export async function removeReaction(articleId: number): Promise<void> {
  await apiClient.delete(`/user/engagement/articles/${articleId}/reactions`);
}

export async function addBookmark(articleId: number, folderName = "default"): Promise<Bookmark> {
  const { data } = await apiClient.post<Bookmark>("/user/engagement/bookmarks", {
    article_id: articleId,
    folder_name: folderName,
  });
  return data;
}

export async function removeBookmark(articleId: number): Promise<void> {
  await apiClient.delete(`/user/engagement/bookmarks/${articleId}`);
}

export async function listMyBookmarks(folderName?: string): Promise<Bookmark[]> {
  const { data } = await apiClient.get<Bookmark[]>("/user/engagement/bookmarks", {
    params: folderName ? { folder_name: folderName } : undefined,
  });
  return data;
}


export async function followEntity(
  followableType: "User" | "Category" | "Topic",
  followableId: number,
): Promise<{ followed?: boolean; already_following?: boolean }> {
  const { data } = await apiClient.post("/user/engagement/follow", {
    followable_type: followableType,
    followable_id: followableId,
  });
  return data;
}

export async function unfollowEntity(
  followableType: string,
  followableId: number,
): Promise<void> {
  await apiClient.delete(`/user/engagement/follow/${followableType}/${followableId}`);
}

export async function listMyFollowings(followableType?: string): Promise<Following[]> {
  const { data } = await apiClient.get<Following[]>("/user/engagement/following", {
    params: followableType ? { followable_type: followableType } : undefined,
  });
  return data;
}

export async function checkFollowing(
  followableType: string,
  followableId: number,
): Promise<boolean> {
  const { data } = await apiClient.get<{ is_following: boolean }>(
    "/user/engagement/following/check",
    { params: { followable_type: followableType, followable_id: followableId } },
  );
  return data.is_following;
}