import { useState } from "react";

import {
  useArticleSyndications,
  useSyncSyndicatedArticle,
  useSyndicateArticle,
  useSyndicationPartners,
} from "@/hooks/useWireSyndication";
import { formatDateTime } from "@/lib/utils";

interface SyndicationPanelProps {
  articleId: number;
}

export default function SyndicationPanel({ articleId }: SyndicationPanelProps) {
  const { data: partners } = useSyndicationPartners();
  const { data: syndications } = useArticleSyndications(articleId);
  const syndicateMutation = useSyndicateArticle(articleId);
  const syncMutation = useSyncSyndicatedArticle(articleId);

  const [selectedPartnerId, setSelectedPartnerId] = useState(0);

  function handleSyndicate(e: React.FormEvent) {
    e.preventDefault();
    syndicateMutation.mutate(selectedPartnerId, { onSuccess: () => setSelectedPartnerId(0) });
  }

  return (
    <div className="syndication-panel">
      <h4>সিন্ডিকেশন</h4>

      {syndications && syndications.length > 0 && (
        <div className="syndications-list">
          {syndications.map((s) => (
            <div key={s.id} className="syndication-item">
              <span className={`badge-status status-${s.status === "synced" ? "resolved" : "open"}`}>
                {s.status}
              </span>
              <span>পার্টনার #{s.partner_id}</span>
              {s.synced_at && <span>{formatDateTime(s.synced_at)}</span>}
              {s.status === "scheduled" && (
                <button className="link-button" onClick={() => syncMutation.mutate(s.id)} disabled={syncMutation.isPending}>
                  সিঙ্ক করো
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSyndicate} className="inline-create-form">
        <select value={selectedPartnerId} onChange={(e) => setSelectedPartnerId(Number(e.target.value))}>
          <option value={0}>-- পার্টনার বেছে নাও --</option>
          {partners?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.partner_name}
            </option>
          ))}
        </select>
        <button type="submit" className="btn-secondary" disabled={syndicateMutation.isPending || selectedPartnerId === 0}>
          {syndicateMutation.isPending ? "যোগ হচ্ছে..." : "সিন্ডিকেট করো"}
        </button>
      </form>
    </div>
  );
}