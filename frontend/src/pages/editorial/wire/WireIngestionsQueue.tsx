import { useState } from "react";

import AdminDrawer from "@/components/admin/AdminDrawer";
import DataToolbar from "@/components/admin/DataToolbar";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { useMapWireIngestion, useRejectWireIngestion, useSimulateWireIngest, useWireIngestions, useWireSources } from "@/hooks/useWireSyndication";
import { formatDateTime } from "@/lib/utils";

const CHIPS = [
  { key: "pending", label: "নতুন" },
  { key: "mapped", label: "গৃহীত" },
  { key: "rejected", label: "বাতিল" },
  { key: "", label: "সব" },
];
const LABEL: Record<string, [string, string]> = { pending: ["নতুন", "is-warn"], mapped: ["গৃহীত", "is-ok"], rejected: ["বাতিল", ""] };

export default function WireIngestionsQueuePage() {
  const [statusFilter, setStatusFilter] = useState("pending");
  const [search, setSearch] = useState("");
  const { data: ingestions, isLoading, isError, refetch } = useWireIngestions(statusFilter || undefined);
  const { data: sources } = useWireSources();
  const simulateMutation = useSimulateWireIngest();
  const mapMutation = useMapWireIngestion();
  const rejectMutation = useRejectWireIngestion();
  const confirm = useConfirm();
  const toast = useToast();

  const [drawer, setDrawer] = useState(false);
  const [sourceId, setSourceId] = useState(0);
  const [externalId, setExternalId] = useState("");
  const [headline, setHeadline] = useState("");
  const [body, setBody] = useState("");
  const [mappingArticleId, setMappingArticleId] = useState<Record<number, string>>({});

  function handleSimulate(e: React.FormEvent) {
    e.preventDefault();
    simulateMutation.mutate(
      { sourceId, externalId, headline, body },
      {
        onSuccess: () => {
          setExternalId("");
          setHeadline("");
          setBody("");
          setDrawer(false);
          toast.success("ইনজেশন যোগ হয়েছে");
        },
      },
    );
  }

  function handleMap(ingestionId: number) {
    const articleId = mappingArticleId[ingestionId];
    if (!articleId) return;
    mapMutation.mutate({ ingestionId, articleId: Number(articleId) }, { onSuccess: () => toast.success("আর্টিকেলে ম্যাপ হয়েছে") });
  }

  async function handleReject(id: number) {
    const ok = await confirm({ title: "খবরটি প্রত্যাখ্যান করবেন?", message: "এটি কিউ থেকে বাদ যাবে।", confirmLabel: "প্রত্যাখ্যান" });
    if (ok) rejectMutation.mutate(id, { onSuccess: () => toast.success("প্রত্যাখ্যান করা হয়েছে") });
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const q = search.trim().toLowerCase();
  const list = (ingestions ?? []).filter((i) => !q || i.raw_content.headline.toLowerCase().includes(q));

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            ওয়্যার ইনজেশন কিউ<span className="count">{(ingestions?.length ?? 0).toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>বাইরের সংস্থার খবর — আর্টিকেলে ম্যাপ করুন বা বাদ দিন</p>
        </div>
        <button type="button" className="btn-secondary" onClick={() => setDrawer(true)}>
          🧪 টেস্ট ইনজেশন
        </button>
      </div>

      <DataToolbar search={search} onSearch={setSearch} placeholder="হেডলাইনে খুঁজুন" chips={CHIPS} activeChip={statusFilter} onChip={setStatusFilter} />

      {list.length === 0 ? (
        <EmptyState title="কিউ খালি" hint="এই ফিল্টারে কোনো খবর নেই।" />
      ) : (
        <div className="wire-list">
          {list.map((ing) => {
            const [lbl, tone] = LABEL[ing.status] ?? [ing.status, ""];
            return (
              <article key={ing.id} className="wire-card">
                <header>
                  <h3>{ing.raw_content.headline}</h3>
                  <span className={`st-badge ${tone}`}>{lbl}</span>
                </header>
                <p>{ing.raw_content.body}</p>
                <small>{formatDateTime(ing.created_at)}</small>
                {ing.status === "pending" && (
                  <footer>
                    <input
                      type="number"
                      placeholder="আর্টিকেল ID"
                      aria-label="আর্টিকেল ID"
                      value={mappingArticleId[ing.id] ?? ""}
                      onChange={(e) => setMappingArticleId({ ...mappingArticleId, [ing.id]: e.target.value })}
                    />
                    <button type="button" className="btn-primary btn-sm" onClick={() => handleMap(ing.id)} disabled={mapMutation.isPending || !mappingArticleId[ing.id]}>
                      গ্রহণ
                    </button>
                    <button type="button" className="btn-secondary btn-sm is-danger" onClick={() => handleReject(ing.id)} disabled={rejectMutation.isPending}>
                      বাতিল
                    </button>
                  </footer>
                )}
              </article>
            );
          })}
        </div>
      )}

      <AdminDrawer open={drawer} title="টেস্ট ইনজেশন (ডেভ)" onClose={() => setDrawer(false)}>
        <form onSubmit={handleSimulate} className="admin-form">
          <p className="field-hint">বাস্তবে খবর external webhook থেকে আসে — এই ফর্ম শুধু পরীক্ষার জন্য।</p>
          <label>
            সোর্স
            <select value={sourceId} onChange={(e) => setSourceId(Number(e.target.value))} required>
              <option value={0}>বেছে নিন…</option>
              {sources?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            External ID
            <input value={externalId} onChange={(e) => setExternalId(e.target.value)} required />
          </label>
          <label>
            হেডলাইন
            <input value={headline} onChange={(e) => setHeadline(e.target.value)} required />
          </label>
          <label>
            বডি
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} required />
          </label>
          {simulateMutation.isError && <p className="form-error">ব্যর্থ — external ID হয়তো ডুপ্লিকেট।</p>}
          <div className="drawer-actions">
            <button type="button" className="btn-secondary" onClick={() => setDrawer(false)}>
              বাতিল
            </button>
            <button type="submit" className="btn-primary" disabled={simulateMutation.isPending || sourceId === 0}>
              ইনজেস্ট করুন
            </button>
          </div>
        </form>
      </AdminDrawer>
    </div>
  );
}
