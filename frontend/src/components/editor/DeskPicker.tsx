import { useQueryClient } from "@tanstack/react-query";

import { updateArticleMeta } from "@/api/articles";
import { useToast } from "@/components/common/UiFeedback";
import { useDesksOverview } from "@/hooks/useNewsroom";

/** লেখার ডেস্ক বদলান — ডেস্কবোর্ডে লেখাটি সেই ডেস্কের পাইপলাইনে দেখাবে */
export default function DeskPicker({ articleId, deskId }: { articleId: number; deskId: number | null | undefined }) {
  const { data: desks } = useDesksOverview();
  const qc = useQueryClient();
  const toast = useToast();
  if (!desks?.length) return null;
  return (
    <label className="desk-picker">
      ডেস্ক
      <select
        value={deskId ?? ""}
        onChange={async (e) => {
          if (!e.target.value) return;
          try {
            await updateArticleMeta(articleId, { desk_id: Number(e.target.value) } as never);
            toast.success("ডেস্ক বদলানো হয়েছে");
            qc.invalidateQueries({ queryKey: ["editorialArticle", articleId] });
            qc.invalidateQueries({ queryKey: ["desks-overview"] });
          } catch {
            toast.error("ডেস্ক বদলানো যায়নি");
          }
        }}
      >
        <option value="">— বাছুন —</option>
        {desks.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
    </label>
  );
}
