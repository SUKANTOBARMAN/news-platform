import { useQuery } from "@tanstack/react-query";

import { getArticleChecklist } from "@/api/articles";

const ICON: Record<string, string> = { error: "⛔", warn: "⚠️", info: "ℹ️" };

/** প্রকাশের আগের যাচাই-তালিকা: সার্ভার থেকে আসে, প্রতিটি অটোসেভের পর হালনাগাদ হয়। */
export default function PublishChecklistPanel({ articleId }: { articleId: number }) {
  const { data, isLoading } = useQuery({
    queryKey: ["article-checklist", articleId],
    queryFn: () => getArticleChecklist(articleId),
    staleTime: 5_000,
  });

  return (
    <div className="workspace-panel publish-checklist">
      <h3 className="panel-title">প্রকাশের আগে যাচাই</h3>
      {isLoading && <p className="muted">যাচাই হচ্ছে…</p>}
      {data && (
        <>
          <p className="muted">
            {data.words.toLocaleString("bn-BD")} শব্দ · প্রায় {data.reading_minutes.toLocaleString("bn-BD")} মিনিটের পাঠ
          </p>
          {data.items.length === 0 ? (
            <p className="checklist-ok">✅ সব ঠিক আছে — প্রকাশের জন্য প্রস্তুত।</p>
          ) : (
            <ul className="checklist-list">
              {data.items.map((it, i) => (
                <li key={`${it.code}-${i}`} className={`checklist-item is-${it.level}`}>
                  <span aria-hidden>{ICON[it.level] ?? "•"}</span> {it.message}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
