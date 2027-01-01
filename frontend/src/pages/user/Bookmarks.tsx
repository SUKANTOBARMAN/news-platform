import { useState } from "react";
import { Link } from "react-router-dom";

import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useToast } from "@/components/common/UiFeedback";
import { useMyBookmarks, useRemoveBookmark } from "@/hooks/useEngagement";
import { formatDate } from "@/lib/utils";

const FOLDER_LABEL: Record<string, string> = { default: "সব সংরক্ষিত", read_later: "পরে পড়ব" };

export default function BookmarksPage() {
  const { data: bookmarks, isLoading, isError, refetch } = useMyBookmarks();
  const removeMutation = useRemoveBookmark();
  const toast = useToast();
  const [folder, setFolder] = useState("all");

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage message="বুকমার্ক দেখতে লগইন করতে হবে।" onRetry={() => refetch()} />;

  const all = bookmarks ?? [];
  const folders = Array.from(new Set(all.map((b) => b.folder_name)));
  const shown = folder === "all" ? all : all.filter((b) => b.folder_name === folder);

  return (
    <div className="bookmarks-page">
      <h2>আমার সংরক্ষিত লেখা</h2>

      {all.length > 0 && (
        <div className="bm-tabs" role="tablist">
          <button type="button" className={`bm-tab ${folder === "all" ? "is-on" : ""}`} onClick={() => setFolder("all")}>
            সব ({all.length.toLocaleString("bn-BD")})
          </button>
          {folders.map((f) => (
            <button key={f} type="button" className={`bm-tab ${folder === f ? "is-on" : ""}`} onClick={() => setFolder(f)}>
              {FOLDER_LABEL[f] ?? f} ({all.filter((b) => b.folder_name === f).length.toLocaleString("bn-BD")})
            </button>
          ))}
        </div>
      )}

      {all.length === 0 && <EmptyState title="এখনো কিছু সংরক্ষণ করেননি" hint="পছন্দের লেখায় বুকমার্ক চাপুন।" actionTo="/" actionLabel="হোমপেজে যান" />}

      <div className="bm-list">
        {shown.map((b) => (
          <article key={b.id} className="bm-item">
            {b.article?.featured_image_url ? (
              <img className="bm-thumb" src={b.article.featured_image_url} alt="" loading="lazy" />
            ) : (
              <div className="bm-thumb bm-thumb-empty" aria-hidden="true" />
            )}
            <div className="bm-body">
              {b.article?.kicker && <small className="bm-kicker">{b.article.kicker}</small>}
              {b.article ? (
                <Link to={`/articles/${b.article.slug}`} className="bm-title">
                  {b.article.headline}
                </Link>
              ) : (
                <span className="bm-title">লেখাটি আর পাওয়া যাচ্ছে না</span>
              )}
              <small className="bm-meta">{formatDate(b.created_at)}-এ সংরক্ষিত</small>
              {b.note && <p className="bm-note">{b.note}</p>}
            </div>
            <button
              type="button"
              className="bm-remove"
              aria-label="সংরক্ষণ থেকে সরান"
              disabled={removeMutation.isPending}
              onClick={() => removeMutation.mutate(b.article_id, { onSuccess: () => toast.success("সরানো হয়েছে") })}
            >
              ✕
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
