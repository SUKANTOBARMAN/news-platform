import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import DataToolbar from "@/components/admin/DataToolbar";
import Pager from "@/components/admin/Pager";
import RowActions from "@/components/admin/RowActions";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { HolderChip } from "@/components/common/ArticleTrail";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { useWorkspaceActions, useWorkspaceArticles, useWorkspaceSummary } from "@/hooks/useWorkspace";
import { formatDateTime } from "@/lib/utils";

export const ARTICLE_STATUS: Record<string, [string, string]> = {
  draft: ["খসড়া", ""],
  in_review: ["রিভিউতে", "warn"],
  fact_checking: ["ফ্যাক্ট-চেক", "warn"],
  approved: ["অনুমোদিত", "ok"],
  scheduled: ["শিডিউলড", "ok"],
  published: ["প্রকাশিত", "ok"],
  archived: ["আর্কাইভ", ""],
};

const CHIPS = [
  { key: "", label: "সব" },
  ...Object.entries(ARTICLE_STATUS).map(([key, [label]]) => ({ key, label })),
];
const SIZE = 15;

export default function MyArticlesPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const actions = useWorkspaceActions();
  const { data: summary } = useWorkspaceSummary();
  const isDesk = !!summary?.desk;

  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [chip, setChip] = useState("");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<"updated" | "newest" | "views" | "published">("updated");

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading, isError, refetch } = useWorkspaceArticles({
    scope, status_filter: chip || undefined, q: q || undefined, sort, skip: (page - 1) * SIZE, limit: SIZE,
  });
  const bn = (n: number) => n.toLocaleString("bn-BD");

  async function onArchive(id: number, title: string) {
    if (!(await confirm({ title: "আর্কাইভ করবেন?", message: `"${title}" আর্কাইভে যাবে। পরে পুনরুদ্ধার করা যাবে।`, confirmLabel: "আর্কাইভ" }))) return;
    actions.archive.mutate(id, { onSuccess: () => toast.success("আর্কাইভ হয়েছে"), onError: () => toast.error("আর্কাইভ করা যায়নি (অনুমতি নেই?)") });
  }

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            {scope === "mine" ? "আমার লেখা" : "সব লেখা"}
            <span className="count">{bn(data?.total ?? 0)}টি</span>
          </h2>
          <p>খসড়া থেকে প্রকাশ — সব অবস্থার লেখা এক জায়গায়</p>
        </div>
        <Link to="/editorial/articles/new" className="btn-primary">+ নতুন আর্টিকেল</Link>
      </div>

      {summary && (
        <div className="kpi-strip">
          <div className="kpi"><small>খসড়া</small><b>{bn(summary.articles.draft ?? 0)}</b></div>
          <div className="kpi"><small>রিভিউতে</small><b>{bn((summary.articles.in_review ?? 0) + (summary.articles.fact_checking ?? 0))}</b></div>
          <div className="kpi"><small>প্রকাশিত</small><b>{bn(summary.articles.published ?? 0)}</b></div>
          <div className="kpi"><small>মোট পাঠক-ভিউ</small><b>{bn(summary.total_views)}</b></div>
        </div>
      )}

      {isDesk && (
        <div className="data-chips" role="group" style={{ marginBottom: 8 }}>
          <button type="button" className={`data-chip ${scope === "mine" ? "is-on" : ""}`} onClick={() => { setScope("mine"); setPage(1); }}>আমার লেখা</button>
          <button type="button" className={`data-chip ${scope === "all" ? "is-on" : ""}`} onClick={() => { setScope("all"); setPage(1); }}>সব লেখা (ডেস্ক)</button>
        </div>
      )}

      <DataToolbar search={search} onSearch={setSearch} placeholder="শিরোনাম বা slug খুঁজুন" chips={CHIPS} activeChip={chip} onChip={(k) => { setChip(k); setPage(1); }} />

      <label className="sort-line">
        সাজান:{" "}
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
          <option value="updated">সর্বশেষ বদল</option>
          <option value="newest">নতুন আগে</option>
          <option value="views">বেশি পঠিত</option>
          <option value="published">প্রকাশের সময়</option>
        </select>
      </label>

      {isLoading ? <Loading /> : isError ? <ErrorMessage onRetry={() => refetch()} /> : (data?.items.length ?? 0) === 0 ? (
        <EmptyState title="কোনো লেখা নেই" hint="ফিল্টার বদলান অথবা নতুন আর্টিকেল শুরু করুন।" actionTo="/editorial/articles/new" actionLabel="নতুন আর্টিকেল" />
      ) : (
        <div className="data-box">
          <table className="admin-table dt">
            <thead>
              <tr><th>শিরোনাম</th><th style={{ width: 240 }}>অবস্থা ও এখন কার কাছে</th><th style={{ width: 90 }}>ভিউ</th><th style={{ width: 170 }}>সর্বশেষ</th><th style={{ width: 90 }} /></tr>
            </thead>
            <tbody>
              {data!.items.map((a) => {
                const [label, tone] = ARTICLE_STATUS[a.status] ?? [a.status, ""];
                return (
                  <tr key={a.id}>
                    <td>
                      <div className="cell-stack">
                        <Link to={`/editorial/articles/${a.id}`}><b>{a.headline}</b></Link>
                        <small>{a.kicker ?? a.slug}</small>
                      </div>
                    </td>
                    <td><span className={`st-badge ${tone ? `is-${tone}` : ""}`}>{label}</span><div style={{ marginTop: 4 }}><HolderChip a={a} compact /></div></td>
                    <td className="cell-num">{bn(a.view_count)}</td>
                    <td>{formatDateTime(a.published_at ?? a.scheduled_at ?? "") || "—"}</td>
                    <td>
                      <RowActions
                        editTo={`/editorial/articles/${a.id}`}
                        menu={[
                          { label: "কপি করে নতুন খসড়া", onClick: () => actions.duplicate.mutate(a.id, { onSuccess: (n) => { toast.success("কপি তৈরি হয়েছে"); navigate(`/editorial/articles/${n.id}`); }, onError: () => toast.error("কপি করা যায়নি") }) },
                          ...(a.status === "archived"
                            ? [{ label: "পুনরুদ্ধার", onClick: () => actions.restore.mutate(a.id, { onSuccess: () => toast.success("খসড়ায় ফেরানো হয়েছে"), onError: () => toast.error("অনুমতি নেই") }) }]
                            : [{ label: "আর্কাইভ", danger: true, onClick: () => onArchive(a.id, a.headline) }]),
                        ]}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Pager page={page} pages={Math.max(1, Math.ceil((data?.total ?? 0) / SIZE))} total={data?.total ?? 0} size={SIZE} onPage={setPage} />
        </div>
      )}
    </div>
  );
}
