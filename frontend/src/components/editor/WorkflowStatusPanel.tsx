import "@/components/admin/dataPages.css";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/api/client";
import { useAllUsers } from "@/hooks/admin/useUsersAdmin";
import { useToast } from "@/components/common/UiFeedback";
import { useStatusHistory, useWorkspaceActions } from "@/hooks/useWorkspace";
import { formatDateTime } from "@/lib/utils";
import type { Article } from "@/types";

const WORKFLOW_LABELS: Record<string, string> = {
  draft: "খসড়া",
  in_review: "রিভিউতে",
  fact_checking: "ফ্যাক্ট-চেকিং",
  approved: "অনুমোদিত",
  scheduled: "শিডিউল করা",
  published: "প্রকাশিত",
  archived: "আর্কাইভড",
};

type Step = { to: string; label: string; needsNote?: boolean };
const NEXT_STEPS: Record<string, Step[]> = {
  draft: [{ to: "in_review", label: "রিভিউতে পাঠাও" }],
  in_review: [
    { to: "fact_checking", label: "ফ্যাক্ট-চেকিং-এ পাঠাও" },
    { to: "approved", label: "ফ্যাক্ট-চেক ছাড়াই অনুমোদন করো" },
    { to: "draft", label: "← লেখককে ফেরত পাঠাও (কারণসহ)", needsNote: true },
  ],
  fact_checking: [
    { to: "approved", label: "অনুমোদন করো" },
    { to: "in_review", label: "← রিভিউতে ফেরত পাঠাও" },
  ],
  approved: [{ to: "in_review", label: "← রিভিউতে ফেরত পাঠাও" }],
};

interface WorkflowStatusPanelProps {
  article: Article;
}

export default function WorkflowStatusPanel({ article }: WorkflowStatusPanelProps) {
  const queryClient = useQueryClient();
  const { data: allUsers } = useAllUsers();
  const [isTransitioning, setIsTransitioning] = useState(false);
  const toast = useToast();
  const actions = useWorkspaceActions();
  const { data: history } = useStatusHistory(article.id);
  const [pending, setPending] = useState<Step | null>(null);
  const [note, setNote] = useState("");
  const [unpub, setUnpub] = useState(false);

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["editorialArticle", article.id] });
  }

  async function handleTransition(to: string, withNote?: string) {
    setIsTransitioning(true);
    try {
      await apiClient.post(`/editorial/articles/${article.id}/transition`, null, {
        params: { new_status: to, note: withNote || undefined },
      });
      invalidate();
      queryClient.invalidateQueries({ queryKey: ["article-history", article.id] });
      queryClient.invalidateQueries({ queryKey: ["workspace"] });
      toast.success("অবস্থা বদলানো হয়েছে");
    } catch (e) {
      const d = (e as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      toast.error(typeof d === "string" ? d : "এই ধাপে যাওয়া যায়নি");
    } finally {
      setIsTransitioning(false);
      setPending(null);
      setNote("");
    }
  }

  function submitUnpublish() {
    actions.unpublish.mutate(
      { id: article.id, note },
      { onSuccess: () => { toast.success("সাইট থেকে নামানো হয়েছে"); setUnpub(false); setNote(""); invalidate(); }, onError: () => toast.error("আনপাবলিশ করা যায়নি (কারণ লিখুন / অনুমতি দেখুন)") },
    );
  }

  async function handleAssign(editorId: number) {
    if (!editorId) return;
    await apiClient.post(`/editorial/articles/${article.id}/assign-editor`, null, {
      params: { editor_id: editorId },
    });
    invalidate();
  }

  async function handleHomepagePositionChange(position: string) {
    await apiClient.patch(`/editorial/articles/${article.id}`, { homepage_position: position || null });
    invalidate();
  }

  return (
    <div className="workflow-panel">
      <p className="sidebar-panel-label">এডিটোরিয়াল ওয়ার্কফ্লো</p>
      <span className={`status-badge status-${article.status}`}>
        {WORKFLOW_LABELS[article.status] ?? article.status}
      </span>

      {(NEXT_STEPS[article.status] ?? []).map((step) => (
        <button
          key={step.to}
          className="btn-secondary workflow-next-btn"
          onClick={() => (step.needsNote ? setPending(step) : handleTransition(step.to))}
          disabled={isTransitioning}
        >
          {isTransitioning ? "প্রসেসিং..." : `→ ${step.label}`}
        </button>
      ))}

      {pending && (
        <div className="workflow-note">
          <label className="workflow-field">
            ফেরত পাঠানোর কারণ (লেখক দেখতে পাবে)
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="যেমন: দ্বিতীয় সূত্র যোগ করুন, শিরোনাম ছোট করুন" />
          </label>
          <button className="btn-primary" disabled={!note.trim() || isTransitioning} onClick={() => handleTransition(pending.to, note)}>ফেরত পাঠাও</button>{" "}
          <button className="btn-secondary" onClick={() => { setPending(null); setNote(""); }}>বাতিল</button>
        </div>
      )}

      {article.status === "published" && (
        <>
          {!unpub ? (
            <button className="btn-secondary workflow-next-btn" onClick={() => setUnpub(true)}>⤓ সাইট থেকে নামাও (আনপাবলিশ)</button>
          ) : (
            <div className="workflow-note">
              <label className="workflow-field">
                আনপাবলিশের কারণ
                <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="যেমন: তথ্যগত ভুল, আইনি কারণ" />
              </label>
              <button className="btn-primary" disabled={!note.trim() || actions.unpublish.isPending} onClick={submitUnpublish}>নামাও</button>{" "}
              <button className="btn-secondary" onClick={() => { setUnpub(false); setNote(""); }}>বাতিল</button>
            </div>
          )}
        </>
      )}

      <label className="workflow-field">
        অ্যাসাইনড এডিটর
        <select
          value={article.assigned_editor_id ?? 0}
          onChange={(e) => handleAssign(Number(e.target.value))}
        >
          <option value={0}>-- কাউকে অ্যাসাইন করো --</option>
          {allUsers?.map((u) => (
            <option key={u.id} value={u.id}>
              {u.first_name} {u.last_name}
            </option>
          ))}
        </select>
      </label>

      <label className="workflow-field">
        হোমপেজ পজিশন
        <select
          value={article.homepage_position ?? ""}
          onChange={(e) => handleHomepagePositionChange(e.target.value)}
        >
          <option value="">-- সাধারণ --</option>
          <option value="lead">লিড নিউজ</option>
          <option value="breaking_ticker">ব্রেকিং টিকার</option>
          <option value="scroll_bar">স্ক্রল বার</option>
          <option value="popup_notification">পপ-আপ নোটিফিকেশন</option>
        </select>
      </label>

      {history && history.length > 0 && (
        <details className="workflow-history" open>
          <summary>স্ট্যাটাস ইতিহাস ({history.length.toLocaleString("bn-BD")})</summary>
          <ul className="timeline">
            {history.map((h) => (
              <li key={h.id}>
                <b>{WORKFLOW_LABELS[h.to_status] ?? h.to_status}</b>
                <small>{h.changed_by_name ?? "সিস্টেম"} · {formatDateTime(h.created_at)}</small>
                {h.note && <p className="tl-note">{h.note}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
