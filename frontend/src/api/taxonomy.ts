import { apiClient } from "@/api/client";
import type { Category, Tag } from "@/types";

// ── Public ──

export async function listCategories(topLevelOnly = false): Promise<Category[]> {
  const { data } = await apiClient.get<Category[]>("/public/taxonomy/categories", {
    params: { top_level_only: topLevelOnly },
  });
  return data;
}

export async function getCategoryBySlug(slug: string): Promise<Category> {
  const { data } = await apiClient.get<Category>(`/public/taxonomy/categories/${slug}`);
  return data;
}

export async function listTags(): Promise<Tag[]> {
  const { data } = await apiClient.get<Tag[]>("/public/taxonomy/tags");
  return data;
}

// ── Admin CRUD ──

export interface CategoryCreatePayload {
  name: string;
  slug: string;
  parent_id?: number | null;
  description?: string;
  color_hex?: string;
  is_menu_item?: boolean;
  is_sensitive?: boolean;
  sort_order?: number;
  show_on_homepage?: boolean;
}

export interface CategoryUpdatePayload {
  name?: string;
  description?: string;
  color_hex?: string;
  is_menu_item?: boolean;
  is_sensitive?: boolean;
  sort_order?: number;
  show_on_homepage?: boolean;
  parent_id?: number | null;

}

export async function getCategoryById(id: number): Promise<Category> {
  const all = await listCategories();
  const category = all.find((c) => c.id === id);
  if (!category) throw new Error("Category not found");
  return category;
}

export async function createCategory(payload: CategoryCreatePayload): Promise<Category> {
  const { data } = await apiClient.post<Category>("/admin/taxonomy/categories", payload);
  return data;
}

export async function updateCategory(id: number, payload: CategoryUpdatePayload): Promise<Category> {
  const { data } = await apiClient.patch<Category>(`/admin/taxonomy/categories/${id}`, payload);
  return data;
}

export async function deleteCategory(id: number): Promise<void> {
  await apiClient.delete(`/admin/taxonomy/categories/${id}`);
}

export interface TagCreatePayload {
  name: string;
  slug: string;
  locale?: string;
}

export async function createTag(payload: TagCreatePayload): Promise<Tag> {
  const { data } = await apiClient.post<Tag>("/admin/taxonomy/tags", payload);
  return data;
}

export async function deleteTag(id: number): Promise<void> {
  await apiClient.delete(`/admin/taxonomy/tags/${id}`);
}