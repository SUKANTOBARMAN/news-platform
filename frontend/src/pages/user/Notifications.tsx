import { useState } from "react";
import { useNavigate } from "react-router-dom";

import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useToast } from "@/components/common/UiFeedback";
import { useMarkAllAsRead, useMarkAsRead, useMyNotifications } from "@/hooks/useNotifications";
import { formatDateTime } from "@/lib/utils";

export default function NotificationsPage() {
  const { data: notifications, isLoading, isError, refetch } = useMyNotifications();
  const markOne = useMarkAsRead();
  const markAll = useMarkAllAsRead();
  const toast = useToast();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"all" | "unread">("all");

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage message="নোটিফিকেশন দেখতে লগইন করুন।" onRetry={() => refetch()} />;

  const all = notifications ?? [];
  const unread = all.filter((n) => !n.read_at);
  const shown = tab === "unread" ? unread : all;

  function open(id: number, isRead: boolean, url: string | null) {
    if (!isRead) markOne.mutate(id);
    if (url) {
      if (url.startsWith("/")) navigate(url);
      else window.location.href = url;
    }
  }

  return (
    <div className="notif-page">
      <div className="notif-head">
        <h2>নোটিফিকেশন</h2>
        <button type="button" className="btn-secondary" disabled={unread.length === 0 || markAll.isPending} onClick={() => markAll.mutate(undefined, { onSuccess: () => toast.success("সব পড়া হয়েছে") })}>
          সব পড়া হয়েছে
        </button>
      </div>

      <div className="bm-tabs" role="tablist">
        <button type="button" className={`bm-tab ${tab === "all" ? "is-on" : ""}`} onClick={() => setTab("all")}>
          সব
        </button>
        <button type="button" className={`bm-tab ${tab === "unread" ? "is-on" : ""}`} onClick={() => setTab("unread")}>
          অপঠিত ({unread.length.toLocaleString("bn-BD")})
        </button>
      </div>

      {shown.length === 0 ? (
        <EmptyState title={tab === "unread" ? "সব পড়া হয়ে গেছে" : "কোনো নোটিফিকেশন নেই"} hint="নতুন কিছু এলে এখানে দেখা যাবে।" />
      ) : (
        <div className="notif-list">
          {shown.map((n) => (
            <button key={n.id} type="button" className={`notif-row ${n.read_at ? "" : "is-unread"}`} onClick={() => open(n.id, !!n.read_at, n.action_url)}>
              <span className="notif-dot" />
              <span>
                <b style={{ fontWeight: 500 }}>{n.title}</b>
                {n.body && <small>{n.body}</small>}
                <small>{formatDateTime(n.created_at)}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
