import { useState } from "react";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import {
  useMapWireIngestion,
  useRejectWireIngestion,
  useSimulateWireIngest,
  useWireIngestions,
  useWireSources,
} from "@/hooks/useWireSyndication";
import { formatDateTime } from "@/lib/utils";

const STATUS_FILTERS = ["", "pending", "mapped", "rejected"];

export default function WireIngestionsQueuePage() {
  const [statusFilter, setStatusFilter] = useState("pending");
  const { data: ingestions, isLoading, isError } = useWireIngestions(statusFilter || undefined);
  const { data: sources } = useWireSources();
  const simulateMutation = useSimulateWireIngest();
  const mapMutation = useMapWireIngestion();
  const rejectMutation = useRejectWireIngestion();

  const [showSimulateForm, setShowSimulateForm] = useState(false);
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
          setShowSimulateForm(false);
        },
      },
    );
  }

  function handleMap(ingestionId: number) {
    const articleId = mappingArticleId[ingestionId];
    if (!articleId) return;
    mapMutation.mutate({ ingestionId, articleId: Number(articleId) });
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <div className="admin-index-header">
        <h2>ওয়্যার ইনজেশন কিউ</h2>
        <button className="btn-primary" onClick={() => setShowSimulateForm(!showSimulateForm)}>
          {showSimulateForm ? "বাতিল" : "🧪 ইনজেশন সিমুলেট করো (ডেভ)"}
        </button>
      </div>

      <p className="admin-hint">
        সততার নোট: বাস্তবে এই ইনজেশন একটা external webhook/poller থেকে আসে — এই ফর্মটা
        শুধু ডেভ-টেস্টিং-এর জন্য, ম্যানুয়ালি একটা "বাইরের ওয়্যার থেকে আসা কনটেন্ট" সিমুলেট করছে।
      </p>

      {showSimulateForm && (
        <form onSubmit={handleSimulate} className="admin-form">
          <select value={sourceId} onChange={(e) => setSourceId(Number(e.target.value))} required>
            <option value={0}>-- সোর্স বেছে নাও --</option>
            {sources?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input value={externalId} onChange={(e) => setExternalId(e.target.value)} placeholder="External ID" required />
          <input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="হেডলাইন" required />
          <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="বডি" rows={3} required />
          <button type="submit" className="btn-primary" disabled={simulateMutation.isPending || sourceId === 0}>
            {simulateMutation.isPending ? "পাঠানো হচ্ছে..." : "ইনজেস্ট করো"}
          </button>
          {simulateMutation.isError && <p className="form-error">ব্যর্থ — external_id হয়তো ডুপ্লিকেট।</p>}
        </form>
      )}

      <div className="filter-tabs">
        {STATUS_FILTERS.map((status) => (
          <button
            key={status || "all"}
            className={`filter-tab ${statusFilter === status ? "filter-tab-active" : ""}`}
            onClick={() => setStatusFilter(status)}
          >
            {status || "সব"}
          </button>
        ))}
      </div>

      <div className="wire-ingestions-list">
        {ingestions?.map((ingestion) => (
          <div key={ingestion.id} className="wire-ingestion-card">
            <div className="wire-ingestion-header">
              <h4>{ingestion.raw_content.headline}</h4>
              <span className={`badge-status status-${ingestion.status === "mapped" ? "resolved" : ingestion.status === "rejected" ? "closed" : "open"}`}>
                {ingestion.status}
              </span>
            </div>
            <p>{ingestion.raw_content.body}</p>
            <span className="wire-ingestion-meta">{formatDateTime(ingestion.created_at)}</span>

            {ingestion.status === "pending" && (
              <div className="wire-ingestion-actions">
                <input
                  type="number"
                  placeholder="আর্টিকেল ID (যেখানে ম্যাপ করবে)"
                  value={mappingArticleId[ingestion.id] ?? ""}
                  onChange={(e) => setMappingArticleId({ ...mappingArticleId, [ingestion.id]: e.target.value })}
                />
                <button className="btn-primary" onClick={() => handleMap(ingestion.id)} disabled={mapMutation.isPending}>
                  ম্যাপ করো
                </button>
                <button
                  className="btn-danger"
                  onClick={() => rejectMutation.mutate(ingestion.id)}
                  disabled={rejectMutation.isPending}
                >
                  প্রত্যাখ্যান করো
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      {ingestions?.length === 0 && <p>এই ফিল্টারে কোনো ইনজেশন নেই।</p>}
    </div>
  );
}