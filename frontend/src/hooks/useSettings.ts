import { useQuery } from "@tanstack/react-query";

import { getMenuBySlug, getPageBySlug, listPublicSettings } from "@/api/settings";

export function usePublicSettings() {
  return useQuery({
    queryKey: ["publicSettings"],
    queryFn: listPublicSettings,
    staleTime: 5 * 60_000, // সাইট সেটিংস কম বদলায়, ৫ মিনিট cache যথেষ্ট
  });
}

export function usePage(slug: string) {
  return useQuery({
    queryKey: ["page", slug],
    queryFn: () => getPageBySlug(slug),
    enabled: !!slug,
  });
}

export function useMenu(slug: string) {
  return useQuery({
    queryKey: ["menu", slug],
    queryFn: () => getMenuBySlug(slug),
  });
}

/** সেটিং-লিস্ট থেকে নির্দিষ্ট key-এর ভ্যালু বের করার হেল্পার */
export function useSettingValue(key: string): string | null {
  const { data: settings } = usePublicSettings();
  return settings?.find((s) => s.key === key)?.value ?? null;
}