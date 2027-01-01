import { useState } from "react";
import { Link } from "react-router-dom";

import AdminDrawer from "@/components/admin/AdminDrawer";
import DataToolbar from "@/components/admin/DataToolbar";
import Pager from "@/components/admin/Pager";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useToast } from "@/components/common/UiFeedback";
import { ARTICLE_STATUS } from "@/pages/editorial/MyArticles";
import { useWorkspaceActions, useWorkspaceArticles } from "@/hooks/useWorkspace";
import { formatDateTime } from "@/lib/utils";
import type { ArticleListItem } from "@/types";

const CHIPS = [
  { key: "in_review", label: "রিভিউতে" },
  { key: "fact_checking", label: "ফ্যাক্ট-চেকে" },
  { key: "approved", label: "প্রকাশের অপেক্ষায়" },
  { key: "scheduled", label: "শিডিউলড" },
];
const SIZE = 15;

/** এডিটরের কিউ — ধাপভিত্তিক তালিকা, ক্লিকে সম্পাদনা, এখান থেকেই অনুমোদন/ফেরত (কারণসহ) */
export default function ReviewQueuePage() {
  const toast = useToast();
  const actions = useWorkspaceActions();
  const [chip, setChip] = useState("in_review");
  const [mine, setMine] = useState(false);
  const [page, setPage] = useState(1);
  const [ret, setRet] = useState<ArticleListItem | null>(null);
  const [note, setNote] = useState("");

  const { data, isLoading, isError, refetch } = useWorkspaceArticles({
    scope: "all", status_filter: chip, assigned_to_me: mine || undefined, sort: "newest", skip: (page - 1) * SIZE, limit: SIZE,
  });

  function approve(a: ArticleListItem) {
    actions.transition.mutate({ id: a.id, to: "approved" }, { onSuccess: () => toast.success("অনুমোদিত হয়েছে"), onError: () => toast.error("অনুমোদন করা যায়নি") });
  }
  function sendBack(e: React.FormEvent) {
    e.preventDefault();
    if (!ret) return;
    actions.transition.mutate(
      { id: ret.id, to: "draft", note },
      { onSuccess: () => { toast.success("লেখককে ফেরত পাঠানো হয়েছে"); setRet(null); setNote(""); }, onError: () => toast.error("ফেরত পাঠানো যায়নি") },
    );
  }

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>রিভিউ কিউ<span className="count">{(data?.total ?? 0).toLocaleString("bn-BD")}টি</span></h2>
          <p>সাংবাদিকদের জমা দেওয়া লেখা — অনুমোদন করুন অথবা কারণসহ ফেরত পাঠান</p>
        </div>
      </div>
      <DataToolbar search="" onSearch={() => {}} placeholder="" chips={CHIPS} activeChip={chip} onChip={(k) => { setChip(k); setPage(1); }} />
      <label className="sort-line"><input type="checkbox" checked={mine} onChange={(e) => { setMine(e.target.checked); setPage(1); }} /> শুধু আমাকে দেওয়া</label>

      {isLoading ? <Loading /> : isError ? <ErrorMessage onRetry={() => refetch()} /> : (data?.items.length ?? 0) === 0 ? (
        <EmptyState title="এই ধাপে কোনো লেখা নেই" hint="অন্য ধাপ বেছে দেখুন।" />
      ) : (
        <div className="data-box">
          <table className="admin-table dt">
            <thead><tr><th>শিরোনাম</th><th style={{ width: 120 }}>অবস্থা</th><th style={{ width: 160 }}>আপডেট</th><th style={{ width: 230 }} /></tr></thead>
            <tbody>
              {data!.items.map((a) => {
                const [label, tone] = ARTICLE_STATUS[a.status] ?? [a.status, ""];
                return (
                  <tr key={a.id}>
                    <td><div className="cell-stack"><Link to={`/editorial/articles/${a.id}`}><b>{a.headline}</b></Link><small>{a.kicker ?? a.slug}</small></div></td>
                    <td><span className={`st-badge ${tone ? `is-${tone}` : ""}`}>{label}</span></td>
                    <td>{formatDateTime(a.scheduled_at ?? a.published_at ?? "") || "—"}</td>
                    <td>
                      <Link to={`/editorial/articles/${a.id}`} className="btn-secondary">খুলুন</Link>{" "}
                      {(a.status === "in_review" || a.status === "fact_checking") && (
                        <>
                          <button type="button" className="btn-primary" onClick={() => approve(a)} disabled={actions.transition.isPending}>অনুমোদন</button>{" "}
                          <button type="button" className="btn-secondary" onClick={() => setRet(a)}>ফেরত</button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Pager page={page} pages={Math.max(1, Math.ceil((data?.total ?? 0) / SIZE))} total={data?.total ?? 0} size={SIZE} onPage={setPage} />
        </div>
      )}

      <AdminDrawer open={!!ret} title="লেখককে ফেরত পাঠান" onClose={() => setRet(null)}>
        <form className="admin-form" onSubmit={sendBack}>
          <p><b>{ret?.headline}</b></p>
          <label>কারণ / নির্দেশনা (লেখক দেখবে)<textarea rows={5} value={note} onChange={(e) => setNote(e.target.value)} required placeholder="কী ঠিক করতে হবে লিখুন" /></label>
          <div className="drawer-actions">
            <button type="button" className="btn-secondary" onClick={() => setRet(null)}>বাতিল</button>
            <button type="submit" className="btn-primary" disabled={!note.trim() || actions.transition.isPending}>ফেরত পাঠান</button>
          </div>
        </form>
      </AdminDrawer>
    </div>
  );
}
