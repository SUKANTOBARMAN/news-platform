import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  connectSocialAccount,
  createSocialPost,
  disconnectSocialAccount,
  listArticleSocialPosts,
  listSocialAccounts,
  publishSocialPost,
} from "@/api/social";

export function useSocialAccounts() {
  return useQuery({ queryKey: ["socialAccounts"], queryFn: listSocialAccounts });
}

export function useConnectSocialAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      platform,
      accountHandle,
      accessToken,
    }: {
      platform: string;
      accountHandle: string;
      accessToken: string;
    }) => connectSocialAccount(platform, accountHandle, accessToken),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["socialAccounts"] });
    },
  });
}

export function useDisconnectSocialAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (accountId: number) => disconnectSocialAccount(accountId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["socialAccounts"] });
    },
  });
}

export function useArticleSocialPosts(articleId: number) {
  return useQuery({
    queryKey: ["socialPosts", articleId],
    queryFn: () => listArticleSocialPosts(articleId),
    enabled: !!articleId,
  });
}

export function useCreateSocialPost(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ socialAccountId, customText }: { socialAccountId: number; customText?: string }) =>
      createSocialPost(articleId, socialAccountId, customText),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["socialPosts", articleId] });
    },
  });
}

export function usePublishSocialPost(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: number) => publishSocialPost(postId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["socialPosts", articleId] });
    },
  });
}