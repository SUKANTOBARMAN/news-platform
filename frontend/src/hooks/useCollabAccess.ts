import { useQuery } from "@tanstack/react-query";

import { isNetworkError, loadSnapshot, saveSnapshot } from "@/lib/offline";
import { getCollabAccess, type CollabAccess } from "@/api/collab";

/** সহ-সম্পাদনা চালু আছে কি না (সার্ভার জানায়)। ত্রুটি হলে ক্লাসিক মোড — লেখা আটকায় না। */
export function useCollabAccess(articleId: number) {
  return useQuery<CollabAccess | null>({
    queryKey: ["collab-access", articleId],
    queryFn: async () => {
      try {
        const a = await getCollabAccess(articleId);
        saveSnapshot("collab-access", articleId, a);
        return a;
      } catch (e) {
        // অফলাইনে শেষ জানা অনুমতি ব্যবহার (সার্ভারে ফিরলে আবার যাচাই হয়)
        return isNetworkError(e) ? loadSnapshot<CollabAccess>("collab-access", articleId) : null;
      }
    },
    staleTime: 60_000,
    networkMode: "always",
    refetchOnWindowFocus: false,
  });
}
