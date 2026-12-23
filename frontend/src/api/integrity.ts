import { apiClient } from "@/api/client";
import type { Correction, FactCheck } from "@/types";

/**
 * নোট: এই endpoint গুলো /editorial প্রিফিক্সে থাকলেও backend-এ
 * list_fact_checks ও list_corrections কোনো get_current_user() ডিপেন্ডেন্সি
 * চায় না (শুধু get_db) -- তাই টেকনিক্যালি লগইন ছাড়াই এই দুটো GET কল করা
 * যায়, পাবলিক পেজ থেকেও। create/add endpoint অবশ্যই লগইন লাগে।
 */

export async function createFactCheck(
  claim: string,
  rating: string,
  reviewBody: string,
  articleId?: number,
  claimant?: string,
): Promise<FactCheck> {
  const { data } = await apiClient.post<FactCheck>("/editorial/integrity/fact-checks", {
    claim,
    rating,
    review_body: reviewBody,
    article_id: articleId,
    claimant,
  });
  return data;
}

export async function listFactChecks(): Promise<FactCheck[]> {
  const { data } = await apiClient.get<FactCheck[]>("/editorial/integrity/fact-checks");
  return data;
}

export async function addCorrection(
  articleId: number,
  payload: {
    editor_note?: string;
    original_text?: string;
    corrected_text?: string;
    correction_type?: string;
    is_significant?: boolean;
  },
): Promise<Correction> {
  const { data } = await apiClient.post<Correction>(
    `/editorial/integrity/articles/${articleId}/corrections`,
    payload,
  );
  return data;
}

export async function listCorrections(articleId: number): Promise<Correction[]> {
  const { data } = await apiClient.get<Correction[]>(
    `/editorial/integrity/articles/${articleId}/corrections`,
  );
  return data;
}