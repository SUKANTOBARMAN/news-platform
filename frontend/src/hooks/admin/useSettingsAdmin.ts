import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  addMenuItem,
  createMenu,
  createPage,
  listAdminPages,
  listAllSettings,
  updatePage,
  upsertSetting,
  type PageCreatePayload,
} from "@/api/settings";

export function useAllSettings(group?: string) {
  return useQuery({
    queryKey: ["admin", "settings", group],
    queryFn: () => listAllSettings(group),
  });
}

export function useUpsertSetting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      key,
      value,
      type,
      group,
      isPublic,
    }: {
      key: string;
      value: string;
      type?: string;
      group?: string;
      isPublic?: boolean;
    }) => upsertSetting(key, value, type, group, isPublic),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
      queryClient.invalidateQueries({ queryKey: ["publicSettings"] });
    },
  });
}

export function useCreatePage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: PageCreatePayload) => createPage(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "pages"] });
    },
  });
}

export function useUpdatePage(pageId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<PageCreatePayload> & { is_active?: boolean }) =>
      updatePage(pageId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "pages"] });
    },
  });
}

export function useCreateMenu() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ name, slug }: { name: string; slug: string }) => createMenu(name, slug),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menu"] });
    },
  });
}

export function useAddMenuItem(menuId: number, menuSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ label, url, sortOrder }: { label: string; url: string; sortOrder?: number }) =>
      addMenuItem(menuId, label, url, sortOrder),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menu", menuSlug] });
    },
  });
}
export function useAdminPages() {
  return useQuery({ queryKey: ["admin", "pages"], queryFn: listAdminPages });
}

export function useUpdatePageById() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<PageCreatePayload> & { is_active?: boolean } }) =>
      updatePage(id, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "pages"] }),
  });
}


import { deletePage } from "@/api/settings";

export function useDeletePage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deletePage(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "pages"] }),
  });
}
