import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/api/client";
import { useAllUsers } from "@/hooks/admin/useUsersAdmin";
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

const NEXT_STEPS: Record<string, { to: string; label: string }[]> = {
  draft: [{ to: "in_review", label: "রিভিউতে পাঠাও" }],
  in_review: [
    { to: "fact_checking", label: "ফ্যাক্ট-চেকিং-এ পাঠাও" },
    { to: "approved", label: "ফ্যাক্ট-চেক ছাড়াই অনুমোদন করো" },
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

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["editorialArticle", article.id] });
  }

  async function handleTransition(to: string) {
    setIsTransitioning(true);
    try {
      await apiClient.post(`/editorial/articles/${article.id}/transition`, null, {
        params: { new_status: to },
      });
      invalidate();
    } finally {
      setIsTransitioning(false);
    }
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
          onClick={() => handleTransition(step.to)}
          disabled={isTransitioning}
        >
          {isTransitioning ? "প্রসেসিং..." : `→ ${step.label}`}
        </button>
      ))}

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
    </div>
  );
}
