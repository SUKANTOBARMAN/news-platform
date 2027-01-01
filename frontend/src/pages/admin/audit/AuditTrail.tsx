import { useState } from "react";

import RowActions from "@/components/admin/RowActions";
import "@/components/admin/dataPages.css";
import AdminDrawer from "@/components/admin/AdminDrawer";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { usePurgeTrash, useRestoreTrash, useAuditLogs, useTrash } from "@/hooks/admin/useAudit";
import { formatDateTime } from "@/lib/utils";
import type { AuditLogEntry } from "@/types";
import "@/pages/public/authFlow.css";

const LIMIT = 20;

function Json({ value }: { value: Record<string, unknown> | null }) {
  return <pre>{value ? JSON.stringify(value, null, 2) : "—"}</pre>;
}

function LogsTab() {
  const [q, setQ] = useState("");
  const [entity, setEntity] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<AuditLogEntry | null>(null);
  const { data, isLoading, isError, refetch, isFetching } = useAuditLogs({
    q, entity_type: entity, date_from: from, date_to: to, skip: page * LIMIT, limit: LIMIT,
  });
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(0); };

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / LIMIT));

  return (
    <>
      <div className="audit-filters">
        <input type="search" placeholder="একশন বা মডেল খুঁজুন" value={q} onChange={(e) => reset(setQ)(e.target.value)} aria-label="খুঁজুন" />
        <input type="text" placeholder="মডেল (যেমন Plan)" value={entity} onChange={(e) => reset(setEntity)(e.target.value)} aria-label="মডেল" />
        <input type="date" value={from} onChange={(e) => reset(setFrom)(e.target.value)} aria-label="শুরুর তারিখ" />
        <input type="date" value={to} onChange={(e) => reset(setTo)(e.target.value)} aria-label="শেষ তারিখ" />
      </div>

      {isLoading ? (
        <Loading />
      ) : isError || !data ? (
        <ErrorMessage onRetry={() => refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState title="কোনো লগ নেই" hint="ফিল্টার বদলে দেখুন।" />
      ) : (
        <div className="data-box" style={{ opacity: isFetching ? 0.7 : 1 }}>
          <table className="admin-table dt">
            <thead>
              <tr><th>সময়</th><th>কে</th><th>একশন</th><th>কোথায়</th><th /></tr>
            </thead>
            <tbody>
              {data.items.map((l) => (
                <tr key={l.id}>
                  <td>{formatDateTime(l.created_at)}</td>
                  <td>{l.actor_name ?? "সিস্টেম"}</td>
                  <td><span className="code-pill">{l.action}</span></td>
                  <td>{l.entity_type} #{l.entity_id}</td>
                  <td><RowActions onEdit={() => setOpen(l)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.total > LIMIT && (
        <div className="data-pager">
          <span>মোট {data.total.toLocaleString("bn-BD")}টি</span>
          <div className="pager-btns">
            <button type="button" className="btn-line" disabled={page === 0} onClick={() => setPage(page - 1)}>← আগের</button>
            <span>{(page + 1).toLocaleString("bn-BD")} / {pages.toLocaleString("bn-BD")}</span>
            <button type="button" className="btn-line" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>পরের →</button>
          </div>
        </div>
      )}

      <AdminDrawer open={!!open} onClose={() => setOpen(null)} title="পরিবর্তনের বিবরণ">
        {open && (
          <div className="drawer-body">
            <p>
              <span className="code-pill">{open.action}</span> — {open.entity_type} #{open.entity_id}
              <br />
              <small>{open.actor_name ?? "সিস্টেম"} · {formatDateTime(open.created_at)}</small>
            </p>
            <div className="audit-diff">
              <div className="is-old"><h4>আগে</h4><Json value={open.old_data} /></div>
              <div className="is-new"><h4>পরে</h4><Json value={open.new_data} /></div>
            </div>
          </div>
        )}
      </AdminDrawer>
    </>
  );
}

function TrashTab() {
  const { data, isLoading, isError, refetch } = useTrash();
  const restore = useRestoreTrash();
  const purge = usePurgeTrash();
  const confirm = useConfirm();
  const toast = useToast();
  const fail = (e: unknown) => {
    const d = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
    toast.error(typeof d === "string" ? d : "কাজটি সম্পন্ন হয়নি");
  };

  if (isLoading) return <Loading />;
  if (isError || !data) return <ErrorMessage onRetry={() => refetch()} />;
  if (data.length === 0) return <EmptyState title="রিসাইকেল বিন খালি" hint="মুছে ফেলা পেজ, পোল, পডকাস্ট, ইভেন্ট ও বিজ্ঞাপন এখানে ৩০ দিন থাকে।" />;

  return (
    <div className="data-box">
      <table className="admin-table dt">
        <thead>
          <tr><th>নাম</th><th>ধরন</th><th>কে মুছেছে</th><th>কবে</th><th>বাকি</th><th /></tr>
        </thead>
        <tbody>
          {data.map((t) => (
            <tr key={`${t.kind}-${t.id}`}>
              <td><b>{t.title}</b></td>
              <td>{t.kind_label}</td>
              <td>{t.deleted_by_name ?? "—"}</td>
              <td>{formatDateTime(t.deleted_at)}</td>
              <td>{t.days_left.toLocaleString("bn-BD")} দিন</td>
              <td>
                <RowActions
                  menu={[
                    {
                      label: "পুনরুদ্ধার",
                      onClick: () => restore.mutate({ kind: t.kind, id: t.id }, { onSuccess: () => toast.success("পুনরুদ্ধার হয়েছে"), onError: fail }),
                    },
                    {
                      label: "স্থায়ীভাবে মুছুন",
                      danger: true,
                      onClick: async () => {
                        const ok = await confirm({ title: "স্থায়ীভাবে মুছবেন?", message: `"${t.title}" আর ফেরত আনা যাবে না।`, confirmLabel: "স্থায়ীভাবে মুছুন" });
                        if (ok) purge.mutate({ kind: t.kind, id: t.id }, { onSuccess: () => toast.success("স্থায়ীভাবে মোছা হয়েছে"), onError: fail });
                      },
                    },
                  ]}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AuditTrailPage() {
  const [tab, setTab] = useState<"logs" | "trash">("logs");
  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>অডিট লগ ও রিসাইকেল বিন</h2>
          <p>কে কী বদলেছে (আগে/পরে সহ) এবং মুছে ফেলা জিনিস ফেরত আনা</p>
        </div>
      </div>
      <div className="data-chips" role="tablist" style={{ marginBottom: 12 }}>
        <button type="button" role="tab" aria-selected={tab === "logs"} className={`data-chip ${tab === "logs" ? "is-on" : ""}`} onClick={() => setTab("logs")}>অডিট লগ</button>
        <button type="button" role="tab" aria-selected={tab === "trash"} className={`data-chip ${tab === "trash" ? "is-on" : ""}`} onClick={() => setTab("trash")}>রিসাইকেল বিন</button>
      </div>
      {tab === "logs" ? <LogsTab /> : <TrashTab />}
    </div>
  );
}
