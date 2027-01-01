import { useState } from "react";
import { useNavigate } from "react-router-dom";

import StatusBadge from "@/components/admin/StatusBadge";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useToast } from "@/components/common/UiFeedback";
import { useCategories } from "@/hooks/useTaxonomy";
import { useCompleteAssignment, useMyAssignments } from "@/hooks/useNewsroom";
import { useWorkspaceActions } from "@/hooks/useWorkspace";
import { formatDateTime } from "@/lib/utils";
import "@/pages/editorial/newsroom.css";

export default function MyAssignmentsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { data: assignments, isLoading, isError, refetch } = useMyAssignments();
  const { data: categories } = useCategories();
  const completeMutation = useCompleteAssignment();
  const actions = useWorkspaceActions();
  const [catId, setCatId] = useState<number>(0);

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const now = Date.now();
  const list = assignments ?? [];

  function startDraft(id: number) {
    const cid = catId || categories?.[0]?.id;
    if (!cid) return toast.error("আগে একটি বিভাগ বেছে নিন");
    actions.createDraft.mutate(
      { id, categoryId: cid },
      { onSuccess: (a) => { toast.success("খসড়া তৈরি হয়েছে"); navigate(`/editorial/articles/${a.id}`); }, onError: () => toast.error("খসড়া তৈরি করা যায়নি") },
    );
  }

  return (
    <div className="admin-index-page">
      <div className="data-head"><div><h2>আমার অ্যাসাইনমেন্ট<span className="count">{list.length.toLocaleString("bn-BD")}টি</span></h2><p>আপনাকে দেওয়া কাজ — ডেডলাইনের ক্রমে</p></div></div>
      {list.length === 0 ? <EmptyState title="এখনো কোনো অ্যাসাইনমেন্ট নেই" /> : (
        <div className="assignments-list">
          {list.map((a) => {
            const overdue = a.status === "active" && new Date(a.deadline).getTime() < now;
            return (
              <div key={a.id} className="assignment-card" style={overdue ? { borderColor: "#a4161a" } : undefined}>
                <div className="assignment-header">
                  <StatusBadge status={a.priority} />
                  <StatusBadge status={a.status} />
                  {overdue && <StatusBadge status="overdue" />}
                </div>
                <p>{a.story_brief}</p>
                <p className="assignment-deadline">⏰ ডেডলাইন: {formatDateTime(a.deadline)}</p>
                {a.status === "active" && (
                  <div className="drawer-actions" style={{ justifyContent: "flex-start", gap: 8, flexWrap: "wrap" }}>
                    {a.article_id ? (
                      <button className="btn-secondary" onClick={() => navigate(`/editorial/articles/${a.article_id}`)}>খসড়া খুলুন →</button>
                    ) : (
                      <>
                        <select value={catId} onChange={(e) => setCatId(Number(e.target.value))} aria-label="বিভাগ">
                          <option value={0}>বিভাগ বাছুন</option>
                          {categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                        <button className="btn-secondary" onClick={() => startDraft(a.id)} disabled={actions.createDraft.isPending}>✎ খসড়া শুরু করুন</button>
                      </>
                    )}
                    <button className="btn-primary" disabled={completeMutation.isPending} onClick={() => completeMutation.mutate(a.id, { onSuccess: () => toast.success("সম্পন্ন চিহ্নিত"), onError: () => toast.error("করা যায়নি") })}>✓ সম্পন্ন</button>
                  </div>
                )}
                {a.completed_at && <p className="assignment-completed">সম্পন্ন: {formatDateTime(a.completed_at)}</p>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
