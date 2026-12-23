import { apiClient } from "@/api/client";
import type { CmsPage, Menu, MenuItemNode, Setting } from "@/types";

// ── Public ──

export async function listPublicSettings(): Promise<Setting[]> {
  const { data } = await apiClient.get<Setting[]>("/public/settings/");
  return data;
}

export async function getPageBySlug(slug: string): Promise<CmsPage> {
  const { data } = await apiClient.get<CmsPage>(`/public/settings/pages/${slug}`);
  return data;
}

export async function getMenuBySlug(slug: string): Promise<Menu> {
  const { data } = await apiClient.get<Menu>(`/public/settings/menus/${slug}`);
  return data;
}

// ── Admin ──

export async function upsertSetting(
  key: string,
  value: string,
  type = "string",
  group = "general",
  isPublic = false,
): Promise<Setting> {
  const { data } = await apiClient.put<Setting>("/admin/settings/settings", {
    key,
    value,
    type,
    group,
    is_public: isPublic,
  });
  return data;
}

export async function listAllSettings(group?: string): Promise<Setting[]> {
  const { data } = await apiClient.get<Setting[]>("/admin/settings/settings", {
    params: group ? { group } : undefined,
  });
  return data;
}

export interface PageCreatePayload {
  title: string;
  slug: string;
  content: { blocks: { type: string; text: string }[] };
  meta_title?: string;
  meta_description?: string;
}

export async function createPage(payload: PageCreatePayload): Promise<CmsPage> {
  const { data } = await apiClient.post<CmsPage>("/admin/settings/pages", payload);
  return data;
}

export async function updatePage(
  pageId: number,
  payload: Partial<PageCreatePayload> & { is_active?: boolean },
): Promise<CmsPage> {
  const { data } = await apiClient.patch<CmsPage>(`/admin/settings/pages/${pageId}`, payload);
  return data;
}

export async function createMenu(name: string, slug: string): Promise<Menu> {
  const { data } = await apiClient.post<Menu>("/admin/settings/menus", { name, slug });
  return data;
}

export async function addMenuItem(
  menuId: number,
  label: string,
  url: string,
  sortOrder = 0,
): Promise<MenuItemNode> {
  const { data } = await apiClient.post(`/admin/settings/menus/${menuId}/items`, {
    label,
    url,
    sort_order: sortOrder,
  });
  return data;
}