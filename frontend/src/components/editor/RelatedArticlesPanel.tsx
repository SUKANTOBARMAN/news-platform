import { useState } from "react";

import {
  useAddRelatedArticle,
  useRelatedArticles,
  useRemoveRelatedArticle,
} from "@/hooks/useEditorialArticles";
import { useArticles } from "@/hooks/useArticles";

interface RelatedArticlesPanelProps {
  articleId: number;
}

export default function RelatedArticlesPanel({ articleId }: RelatedArticlesPanelProps) {
  const { data: related } = useRelatedArticles(articleId);
  const { data: allArticles } = useArticles(); // পাবলিশড আর্টিকেলের তালিকা (headline সহ)
  const addMutation = useAddRelatedArticle(articleId);
  const removeMutation = useRemoveRelatedArticle(articleId);

  const [selectedId, setSelectedId] = useState(0);

  function getHeadline(id: number) {
    return allArticles?.find((a) => a.id === id)?.headline ?? `আর্টিকেল #${id}`;
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    addMutation.mutate(selectedId, { onSuccess: () => setSelectedId(0) });
  }

  const availableArticles = allArticles?.filter(
    (a) => a.id !== articleId && !related?.some((r) => r.related_article_id === a.id),
  );

  return (
    <div className="related-articles-panel">
      <p className="sidebar-panel-label">সম্পর্কিত সংবাদ</p>

      <div className="related-list">
        {related?.map((r) => (
          <div key={r.id} className="related-item">
            <span className="related-item-title">{getHeadline(r.related_article_id)}</span>
            <button className="link-button admin-delete" onClick={() => removeMutation.mutate(r.id)}>
              সরাও
            </button>
          </div>
        ))}
        {related?.length === 0 && <p className="disabled-hint">এখনো কিছু যোগ করা হয়নি।</p>}
      </div>

      <form onSubmit={handleAdd} className="related-add-form">
        <select value={selectedId} onChange={(e) => setSelectedId(Number(e.target.value))}>
          <option value={0}>-- আর্টিকেল বেছে নাও --</option>
          {availableArticles?.map((a) => (
            <option key={a.id} value={a.id}>
              {a.headline}
            </option>
          ))}
        </select>
        <button type="submit" className="btn-secondary" disabled={addMutation.isPending || !selectedId}>
          + যোগ করো
        </button>
      </form>
    </div>
  );
}