import { useEffect, useState } from "react";

import { apiClient } from "@/api/client";

interface PublishSchedulePanelProps {
  articleId: number;
  status: string;
  onStatusChange: () => void;
}

const STATUS_LABELS: Record<string, string> = {
  draft: "ড্রাফট",
  in_review: "রিভিউতে",
  fact_checking: "ফ্যাক্ট-চেক",
  approved: "অনুমোদিত",
  scheduled: "শিডিউল করা",
  published: "প্রকাশিত",
  archived: "আর্কাইভড",
};

function formatDhaka(iso: string): string {
  const utc = iso.endsWith("Z") ? iso : iso + "Z"; // ডাটাবেসে UTC, টাইমজোন ছাড়া আসে
  return new Date(utc).toLocaleString("bn-BD", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function errorText(e: unknown, fallback: string): string {
  const detail = (e as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  return typeof detail === "string" ? detail : fallback;
}

export default function PublishSchedulePanel({
  articleId,
  status,
  onStatusChange,
}: PublishSchedulePanelProps) {
  const [scheduledAt, setScheduledAt] = useState("");
  const [plannedAt, setPlannedAt] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // শিডিউল করা থাকলে নির্ধারিত সময়টা সার্ভার থেকে আনা (রিলোডের পরেও দেখানোর জন্য)
  useEffect(() => {
    if (status !== "scheduled") {
      setPlannedAt(null);
      return;
    }
    apiClient
      .get(`/editorial/articles/${articleId}`) // ← তোমার আসল "একটা আর্টিকেল" এন্ডপয়েন্ট
      .then((r) => setPlannedAt(r.data?.scheduled_at ?? null))
      .catch(() => setPlannedAt(null));
  }, [status, articleId]);

  async function handleSubmitForReview() {
    setIsSubmitting(true);
    setError(null);
    try {
      await apiClient.post(`/editorial/articles/${articleId}/submit-for-review`);
      onStatusChange();
    } catch (e) {
      setError(errorText(e, "রিভিউতে পাঠানো যায়নি।"));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!scheduledAt) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await apiClient.post(`/editorial/articles/${articleId}/schedule`, {
        scheduled_at: new Date(scheduledAt).toISOString(), // স্থানীয় সময় → UTC
      });
      setScheduledAt("");
      onStatusChange();
    } catch (e) {
      setError(errorText(e, "শিডিউল করা যায়নি।"));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleUnschedule() {
    setIsSubmitting(true);
    setError(null);
    try {
      await apiClient.post(`/editorial/articles/${articleId}/unschedule`);
      onStatusChange();
    } catch (e) {
      setError(errorText(e, "শিডিউল বাতিল করা যায়নি।"));
    } finally {
      setIsSubmitting(false);
    }
  }

  const minLocal = new Date(Date.now() + 60_000 - new Date().getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);

  return (
    <div className="publish-schedule-panel">
      <p className="sidebar-panel-label">প্রকাশনা</p>
      <span className={`status-badge status-${status}`}>{STATUS_LABELS[status] ?? status}</span>

      {status === "draft" && (
        <div className="schedule-actions">
          <button className="btn-secondary" onClick={handleSubmitForReview} disabled={isSubmitting}>
            রিভিউতে পাঠাও
          </button>
        </div>
      )}

      {status === "approved" && (
        <form onSubmit={handleSchedule} className="schedule-form">
          <label>
            ভবিষ্যতের তারিখে শিডিউল করো
            <input
              type="datetime-local"
              value={scheduledAt}
              min={minLocal}
              onChange={(e) => setScheduledAt(e.target.value)}
            />
          </label>
          <button type="submit" className="btn-secondary" disabled={isSubmitting || !scheduledAt}>
            শিডিউল করো
          </button>
        </form>
      )}

      {status === "scheduled" && (
        <div className="schedule-actions">
          <p className="schedule-hint">
            {plannedAt ? `প্রকাশ হবে: ${formatDhaka(plannedAt)}। ` : ""}
            নির্ধারিত সময়ে এটি নিজে থেকেই পাবলিশ হবে।
          </p>
          <button className="btn-secondary" onClick={handleUnschedule} disabled={isSubmitting}>
            শিডিউল বাতিল করো
          </button>
        </div>
      )}

      {error && <p className="form-error">{error}</p>}
    </div>
  );
}