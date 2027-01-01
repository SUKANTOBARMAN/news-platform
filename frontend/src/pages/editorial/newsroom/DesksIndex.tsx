import { useState } from "react";
import { Link } from "react-router-dom";

import AdminDrawer from "@/components/admin/AdminDrawer";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useToast } from "@/components/common/UiFeedback";
import { useCreateDesk, useDesksOverview } from "@/hooks/useNewsroom";
import "@/pages/editorial/newsroom/deskBoard.css";

const bn = (n: number) => n.toLocaleString("bn-BD");

export default function DesksIndexPage() {
  const { data: desks, isLoading, isError, refetch } = useDesksOverview();
  const createMutation = useCreateDesk();
  const toast = useToast();
  const [drawer, setDrawer] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { name, slug },
      { onSuccess: () => { setName(""); setSlug(""); setDrawer(false); toast.success("ডেস্ক তৈরি হয়েছে — এবার সদস্য ও ক্যাটাগরি যোগ করুন"); refetch(); } },
    );
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;
  const list = desks ?? [];
  const totalLate = list.reduce((s, d) => s + d.overdue, 0);

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>এডিটোরিয়াল ডেস্ক<span className="count">{bn(list.length)}টি</span></h2>
          <p>
            কোন ডেস্কে কত লেখা, কার কাছে আটকে আছে — এক নজরে।
            {totalLate > 0 && <> <span className="pill-late">{bn(totalLate)}টি বিলম্বিত</span></>}
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setDrawer(true)}>+ নতুন ডেস্ক</button>
      </div>

      {list.length === 0 ? (
        <EmptyState title="আপনার কোনো ডেস্ক নেই" hint="ডেস্ক তৈরি করুন, তারপর সদস্য ও ক্যাটাগরি যোগ করুন।" />
      ) : (
        <div className="desk-grid">
          {list.map((d) => (
            <Link key={d.id} to={`/editorial/newsroom/desks/${d.id}`} className="desk-card">
              <div className="desk-head">
                <span className="desk-mark">{d.name.slice(0, 1)}</span>
                <div>
                  <h3>{d.name}</h3>
                  <span className="desk-sub">{d.head ? `প্রধান: ${d.head.name}` : "প্রধান নির্ধারিত নেই"} · {bn(d.member_count)} জন সদস্য</span>
                </div>
              </div>
              <div className="desk-counts">
                <div><b>{bn(d.counts.draft ?? 0)}</b><span>ড্রাফট</span></div>
                <div><b>{bn(d.counts.in_review ?? 0)}</b><span>রিভিউতে</span></div>
                <div><b>{bn(d.counts.approved ?? 0)}</b><span>অনুমোদিত</span></div>
                <div><b>{bn(d.counts.published_today ?? 0)}</b><span>আজ প্রকাশিত</span></div>
              </div>
              <div className="desk-late">
                {d.overdue > 0 ? <span className="pill-late">{bn(d.overdue)}টি বিলম্বিত</span> : <span className="pill-ok">সব সময়মতো</span>}
                {d.oldest_waiting_hours > 0 && <span className="desk-sub">সবচেয়ে পুরনো অপেক্ষা: {bn(Math.round(d.oldest_waiting_hours))} ঘণ্টা</span>}
              </div>
            </Link>
          ))}
        </div>
      )}

      <AdminDrawer open={drawer} title="নতুন ডেস্ক" onClose={() => setDrawer(false)}>
        <form onSubmit={handleCreate} className="admin-form">
          <label>ডেস্কের নাম<input value={name} onChange={(e) => setName(e.target.value)} placeholder="যেমন: জাতীয় ডেস্ক" required /></label>
          <label>Slug<input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="national" required /></label>
          {createMutation.isError && <p className="form-error">তৈরি করা যায়নি — slug হয়তো আগে থেকেই আছে।</p>}
          <div className="drawer-actions">
            <button type="button" className="btn-secondary" onClick={() => setDrawer(false)}>বাতিল</button>
            <button type="submit" className="btn-primary" disabled={createMutation.isPending}>{createMutation.isPending ? "তৈরি হচ্ছে..." : "ডেস্ক তৈরি করুন"}</button>
          </div>
        </form>
      </AdminDrawer>
    </div>
  );
}
