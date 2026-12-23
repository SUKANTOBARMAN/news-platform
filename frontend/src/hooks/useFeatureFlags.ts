import { useQuery } from "@tanstack/react-query";

import { listEnabledFlags } from "@/api/experiments";

/**
 * পুরো অ্যাপে যেকোনো জায়গায় ব্যবহার করা যায় ফিচার কন্ডিশনালি দেখাতে:
 *   const isEnabled = useIsFeatureEnabled("new_comment_ui");
 *   if (isEnabled) { ... নতুন UI দেখাও ... }
 *
 * staleTime বড় রাখা হয়েছে (৫ মিনিট) কারণ ফ্ল্যাগ ঘনঘন বদলায় না, আর প্রতি
 * পেজ-লোডে API কল করা অপ্রয়োজনীয়।
 */
export function useFeatureFlags() {
  return useQuery({
    queryKey: ["featureFlags"],
    queryFn: listEnabledFlags,
    staleTime: 5 * 60_000,
  });
}

export function useIsFeatureEnabled(flagName: string): boolean {
  const { data: flags } = useFeatureFlags();
  return flags?.some((f) => f.name === flagName && f.is_enabled) ?? false;
}