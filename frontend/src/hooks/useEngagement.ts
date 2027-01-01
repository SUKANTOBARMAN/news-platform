import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { checkFollowing, followEntity, listMyFollowings, unfollowEntity } from "@/api/engagement";

import {
  addBookmark,
  addReaction,
  createComment,
  deleteComment,
  listMyBookmarks,
  removeBookmark,
  removeReaction,
} from "@/api/engagement";
import type { ReactionType } from "@/types";

export function useAddComment(articleSlug: string, articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ body, parentId }: { body: string; parentId?: number }) =>
      createComment(articleId, body, parentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["comments", articleSlug] });
    },
  });
}

export function useDeleteComment(articleSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (commentId: number) => deleteComment(commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["comments", articleSlug] });
    },
  });
}

export function useReaction(articleId: number) {
  //const queryClient = useQueryClient();

  const add = useMutation({
    mutationFn: (type: ReactionType) => addReaction(articleId, type),
  });

  const remove = useMutation({
    mutationFn: () => removeReaction(articleId),
  });

  return { add, remove };
}

/**
 * বুকমার্ক আছে কিনা জানার নির্ভরযোগ্য কোনো single-article endpoint backend-এ
 * নেই, তাই পুরো লিস্ট এনে ফ্রন্টএন্ডে চেক করা হচ্ছে -- articleId দিয়ে ফিল্টার।
 * পরে backend-এ GET /bookmarks/check/{article_id} যোগ হলে এটা optimize করা যাবে।
 */
export function useIsBookmarked(articleId: number) {
  const token = localStorage.getItem("access_token");
  const { data: bookmarks } = useQuery({
    queryKey: ["bookmarks"],
    queryFn: () => listMyBookmarks(),
    enabled: !!token,
  });
  return bookmarks?.some((b) => b.article_id === articleId) ?? false;
}

export function useToggleBookmark(articleId: number) {
  const queryClient = useQueryClient();
  const isBookmarked = useIsBookmarked(articleId);

  const mutation = useMutation({
    mutationFn: async () => {
      if (isBookmarked) {
        await removeBookmark(articleId);
      } else {
        await addBookmark(articleId);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
    },
  });

  return { isBookmarked, toggle: mutation.mutate, isPending: mutation.isPending };
}

export function useMyBookmarks(folderName?: string) {
  const token = localStorage.getItem("access_token");
  return useQuery({
    queryKey: ["bookmarks", folderName],
    queryFn: () => listMyBookmarks(folderName),
    enabled: !!token,
  });
}




export function useIsFollowing(followableType: string, followableId: number) {
  const token = localStorage.getItem("access_token");
  return useQuery({
    queryKey: ["isFollowing", followableType, followableId],
    queryFn: () => checkFollowing(followableType, followableId),
    enabled: !!token && !!followableId,
  });
}

export function useToggleFollow(followableType: "User" | "Category" | "Topic", followableId: number) {
  const queryClient = useQueryClient();
  const { data: isFollowing } = useIsFollowing(followableType, followableId);

  const mutation = useMutation({
    mutationFn: async () => {
      if (isFollowing) {
        await unfollowEntity(followableType, followableId);
        return;
      }

      await followEntity(followableType, followableId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["isFollowing", followableType, followableId] });
      queryClient.invalidateQueries({ queryKey: ["myFollowings"] });
    },
  });

  return { isFollowing: isFollowing ?? false, toggle: mutation.mutate, isPending: mutation.isPending };
}

export function useMyFollowings(followableType?: string) {
  const token = localStorage.getItem("access_token");
  return useQuery({
    queryKey: ["myFollowings", followableType],
    queryFn: () => listMyFollowings(followableType),
    enabled: !!token,
  });
}

export function useUnfollow() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ followable_type, followable_id }: { followable_type: string; followable_id: number }) =>
      unfollowEntity(followable_type, followable_id),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["myFollowings"] });
      queryClient.invalidateQueries({
        queryKey: ["isFollowing", variables.followable_type, variables.followable_id],
      });
    },
  });
}
export function useRemoveBookmark() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (articleId: number) => removeBookmark(articleId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bookmarks"] }),
  });
}
