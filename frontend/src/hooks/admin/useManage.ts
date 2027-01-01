import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useConfirm, useToast } from "@/components/common/UiFeedback";

function detail(e: unknown): string {
  const d = (e as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  return typeof d === "string" ? d : "কাজটি সম্পন্ন হয়নি";
}

/**
 * এক লাইনে "নিশ্চিত করো → চালাও → তালিকা রিফ্রেশ → toast" (৪০৯/ব্যবহৃত হলে সার্ভারের কারণ দেখায়)।
 *   const run = useManageAction();
 *   run({ title:"মুছবেন?", message:"…", confirmLabel:"মুছুন", action:() => adsManage.deleteZone(id), success:"মোছা হয়েছে" })
 */
export function useManageAction() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const toast = useToast();
  const m = useMutation({ mutationFn: (fn: () => Promise<unknown>) => fn() });

  return async (o: { title?: string; message?: string; confirmLabel?: string; action: () => Promise<unknown>; success: string }) => {
    if (o.title) {
      const ok = await confirm({ title: o.title, message: o.message ?? "", confirmLabel: o.confirmLabel });
      if (!ok) return;
    }
    try {
      await m.mutateAsync(o.action);
      await qc.invalidateQueries();
      toast.success(o.success);
    } catch (e) {
      toast.error(detail(e));
    }
  };
}

/** EditDrawer-এর onSave-এর জন্য: সফল হলে সব তালিকা রিফ্রেশ */
export function useRefreshAfter() {
  const qc = useQueryClient();
  return async (p: Promise<unknown>) => {
    const r = await p;
    await qc.invalidateQueries();
    return r;
  };
}
