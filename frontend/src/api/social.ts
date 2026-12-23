import { apiClient } from "@/api/client";
import type { SocialAccount, SocialPost } from "@/types";

export async function connectSocialAccount(
  platform: string,
  accountHandle: string,
  accessToken: string,
): Promise<SocialAccount> {
  const { data } = await apiClient.post<SocialAccount>(
    "/editorial/integrity/social-accounts",
    { platform, account_handle: accountHandle, access_token: accessToken },
  );
  return data;
}

export async function listSocialAccounts(): Promise<SocialAccount[]> {
  const { data } = await apiClient.get<SocialAccount[]>("/editorial/integrity/social-accounts");
  return data;
}

export async function disconnectSocialAccount(accountId: number): Promise<void> {
  await apiClient.delete(`/editorial/integrity/social-accounts/${accountId}`);
}

export async function createSocialPost(
  articleId: number,
  socialAccountId: number,
  customText?: string,
): Promise<SocialPost> {
  const { data } = await apiClient.post<SocialPost>(
    `/editorial/integrity/articles/${articleId}/social-posts`,
    { social_account_id: socialAccountId, custom_text: customText },
  );
  return data;
}

export async function publishSocialPost(postId: number): Promise<SocialPost> {
  const { data } = await apiClient.post<SocialPost>(
    `/editorial/integrity/social-posts/${postId}/publish`,
  );
  return data;
}

export async function listArticleSocialPosts(articleId: number): Promise<SocialPost[]> {
  const { data } = await apiClient.get<SocialPost[]>(
    `/editorial/integrity/articles/${articleId}/social-posts`,
  );
  return data;
}