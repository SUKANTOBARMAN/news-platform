import { useState } from "react";

import { useCreateEmbargo } from "@/hooks/useEditorialArticles";

interface EmbargoPanelProps {
  articleId: number;
}

export default function EmbargoPanel({ articleId }: EmbargoPanelProps) {
  const createMutation = useCreateEmbargo(articleId);
  const [embargoUntil, setEmbargoUntil] = useState("");
  const [reason, setReason] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { embargoUntil, reason: reason || undefined },
      {
        onSuccess: () => {
          setEmbargoUntil("");
          setReason("");
        },
      },
    );
  }

  return (
    <div className="embargo-panel">
      <h4>এমবার্গো (নির্দিষ্ট সময়ের আগে পাবলিশ আটকানো)</h4>
      <form onSubmit={handleSubmit} className="inline-create-form">
        <input
          type="datetime-local"
          value={embargoUntil}
          onChange={(e) => setEmbargoUntil(e.target.value)}
          required
        />
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="কারণ (ঐচ্ছিক)" />
        <button type="submit" className="btn-secondary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "যোগ হচ্ছে..." : "এমবার্গো যোগ করো"}
        </button>
      </form>
      {createMutation.isSuccess && (
        <p className="info-banner">এমবার্গো যোগ হয়েছে — এই সময়ের আগে পাবলিশ করা যাবে না।</p>
      )}
    </div>
  );
}