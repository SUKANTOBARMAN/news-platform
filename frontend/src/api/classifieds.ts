import { apiClient } from "@/api/client";
import type { ClassifiedAd, ClassifiedCategory } from "@/types";

// ── Public ──

export async function listClassifiedCategories(): Promise<ClassifiedCategory[]> {
  const { data } = await apiClient.get<ClassifiedCategory[]>("/public/classifieds/categories");
  return data;
}

export async function listClassifiedAds(categoryId?: number): Promise<ClassifiedAd[]> {
  const { data } = await apiClient.get<ClassifiedAd[]>("/public/classifieds/", {
    params: categoryId ? { category_id: categoryId } : undefined,
  });
  return data;
}

export async function getClassifiedAd(adId: number): Promise<ClassifiedAd> {
  const { data } = await apiClient.get<ClassifiedAd>(`/public/classifieds/${adId}`);
  return data;
}

// ── User ──

export interface ClassifiedAdCreatePayload {
  category_id: number;
  title: string;
  description: string;
  price?: number;
  location?: string;
  contact_info: { phone?: string; email?: string; whatsapp?: string };
}

export async function createClassifiedAd(payload: ClassifiedAdCreatePayload): Promise<ClassifiedAd> {
  const { data } = await apiClient.post<ClassifiedAd>("/user/classifieds/", payload);
  return data;
}

export async function listMyClassifiedAds(): Promise<ClassifiedAd[]> {
  const { data } = await apiClient.get<ClassifiedAd[]>("/user/classifieds/my");
  return data;
}

// ── Admin ──

export async function createClassifiedCategory(
  name: string,
  slug: string,
): Promise<ClassifiedCategory> {
  const { data } = await apiClient.post<ClassifiedCategory>("/admin/ads/classified-categories", {
    name,
    slug,
  });
  return data;
}