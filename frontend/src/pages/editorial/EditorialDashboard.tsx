import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { getDashboardSummary } from "@/api/dashboard";
import { useWorkspaceSummary } from "@/hooks/useWorkspace";
import "@/components/admin/dataPages.css";
import "@/pages/editorial/newsroom.css"
export default function EditorialDashboardPage() {
  const { data, isLoading } = useQuery({ queryKey: ["admin-dashboard-summary"], queryFn: getDashboardSummary, retry: false });
  const { data: ws } = useWorkspaceSummary();
  const bn = (n: number) => n.toLocaleString("bn-BD");
  const v = (n?: number) => (isLoading ? "…" : n === undefined ? "—" : new Intl.NumberFormat("bn-BD").format(n));
  return (
    <div className="editorial-dashboard editorial-dashboard-wide">
      <h2>নিউজরুম ড্যাশবোর্ড</h2>
      <div className="dashboard-actions">
        <Link to="/editorial/articles/new" className="btn-primary">
          + নতুন আর্টিকেল লেখো
        </Link>
      </div>

      {ws && (
        <>
          <h3 style={{ margin: "1rem 0 .4rem" }}>আমার কাজ</h3>
          <div className="kpi-strip">
            <Link to="/editorial/articles" className="kpi"><small>খসড়ায়</small><b>{bn(ws.articles.draft ?? 0)}</b></Link>
            <Link to="/editorial/articles" className="kpi"><small>রিভিউয়ের অপেক্ষায়</small><b>{bn((ws.articles.in_review ?? 0) + (ws.articles.fact_checking ?? 0))}</b></Link>
            <Link to="/editorial/articles" className="kpi"><small>এই মাসে প্রকাশ</small><b>{bn(ws.published_this_month)}</b></Link>
            <Link to="/editorial/articles" className="kpi"><small>মোট ভিউ</small><b>{bn(ws.total_views)}</b></Link>
            <Link to="/editorial/newsroom/my-assignments" className={`kpi ${ws.assignments.overdue ? "dash-alert" : ""}`}>
              <small>চলমান অ্যাসাইনমেন্ট{ws.assignments.overdue ? ` · ${bn(ws.assignments.overdue)}টি বিলম্বিত` : ""}</small>
              <b>{bn(ws.assignments.active)}</b>
            </Link>
          </div>
          {ws.desk && (
            <>
              <h3 style={{ margin: "1rem 0 .4rem" }}>ডেস্ক কিউ</h3>
              <div className="kpi-strip">
                <Link to="/editorial/review-queue" className="kpi"><small>রিভিউতে</small><b>{bn(ws.desk.queue.in_review)}</b></Link>
                <Link to="/editorial/review-queue" className="kpi"><small>ফ্যাক্ট-চেকে</small><b>{bn(ws.desk.queue.fact_checking)}</b></Link>
                <Link to="/editorial/review-queue" className="kpi"><small>প্রকাশের অপেক্ষায়</small><b>{bn(ws.desk.queue.approved)}</b></Link>
                <Link to="/editorial/review-queue" className="kpi"><small>শিডিউলড</small><b>{bn(ws.desk.queue.scheduled)}</b></Link>
                <Link to="/editorial/newsroom/pitches" className="kpi"><small>অপেক্ষমাণ পিচ</small><b>{bn(ws.desk.pending_pitches)}</b></Link>
                <Link to="/editorial/newsroom/assignments" className={`kpi ${ws.desk.assignments_overdue ? "dash-alert" : ""}`}><small>বিলম্বিত অ্যাসাইনমেন্ট</small><b>{bn(ws.desk.assignments_overdue)}</b></Link>
              </div>
            </>
          )}
        </>
      )}

      <div className="dash-stats" style={{ marginTop: "1rem" }}>
        <div className="dash-stat"><div className="dash-stat-label">আজ প্রকাশিত</div><div className="dash-stat-value">{v(data?.published_today)}</div></div>
        <div className={`dash-stat ${data && data.in_review > 0 ? "is-alert" : ""}`}><div className="dash-stat-label">রিভিউয়ের অপেক্ষায়</div><div className="dash-stat-value">{v(data?.in_review)}</div></div>
      </div>
      {!!data?.queue.length && (
        <section className="dash-card" style={{ marginTop: "1.1rem" }}>
          <div className="dash-card-head"><h3>রিভিউ কিউ</h3><Link to="/editorial/review-queue">সব দেখুন →</Link></div>
          {data.queue.map((a) => (
            <Link key={a.id} to={`/editorial/articles/${a.id}`} className="dash-row">
              <div className="dash-row-main">
                <div className="dash-row-title">{a.headline}</div>
                <div className="dash-row-sub">{a.byline ?? "লেখক অনির্ধারিত"}</div>
              </div>
              <span className={`dash-badge ${a.status === "fact_checking" ? "is-factcheck" : ""}`}>{a.status === "fact_checking" ? "ফ্যাক্ট-চেক" : "রিভিউতে"}</span>
            </Link>
          ))}
        </section>
      )}

      <div className="admin-dashboard-grid">
        <Link to="/editorial/articles" className="admin-dashboard-card">
          <h3>আমার লেখা</h3>
          <p>খসড়া, রিভিউ ও প্রকাশিত সব লেখা — সার্চ ও ফিল্টারসহ</p>
        </Link>
        <Link to="/editorial/newsroom/assignments" className="admin-dashboard-card">
          <h3>অ্যাসাইনমেন্ট বোর্ড</h3>
          <p>কে কী কাজ করছে, কোনটা বিলম্বিত</p>
        </Link>
        <Link to="/editorial/newsroom/desks" className="admin-dashboard-card">
          <h3>ডেস্ক</h3>
          <p>এডিটোরিয়াল ডেস্ক ম্যানেজমেন্ট</p>
        </Link>
        <Link to="/editorial/review-queue" className="admin-dashboard-card">
          <h3>রিভিউ কিউ</h3>
          <p>সাংবাদিকদের জমা দেওয়া আর্টিকেল রিভিউ ও পাবলিশ করো</p>
        </Link>
        <Link to="/editorial/newsroom/pitches" className="admin-dashboard-card">
          <h3>স্টোরি পিচ</h3>
          <p>পিচ পাঠাও, রিভিউ করো, অ্যাসাইন করো</p>
        </Link>
        <Link to="/editorial/newsroom/my-assignments" className="admin-dashboard-card">
          <h3>আমার অ্যাসাইনমেন্ট</h3>
          <p>তোমাকে দেওয়া অ্যাসাইনমেন্ট দেখো</p>
        </Link>
        <Link to="/editorial/media" className="admin-dashboard-card">
          <h3>মিডিয়া লাইব্রেরি</h3>
          <p>আপলোড করা ছবি দেখো</p>
        </Link>
        <Link to="/podcasts/new" className="admin-dashboard-card">
          <h3>নতুন পডকাস্ট</h3>
          <p>পডকাস্ট শো শুরু করো</p>
        </Link>
        <Link to="/live/new" className="admin-dashboard-card">
          <h3>লাইভ কভারেজ</h3>
          <p>নতুন লাইভ ইভেন্ট শুরু করো</p>
        </Link>
        <Link to="/editorial/factchecks" className="admin-dashboard-card">
          <h3>ফ্যাক্ট-চেক</h3>
          <p>দাবি যাচাই করে প্রকাশ করো</p>
        </Link>
        <Link to="/editorial/wire" className="admin-dashboard-card">
          <h3>ওয়্যার ইনজেশন</h3>
          <p>বাইরের নিউজ ওয়্যার থেকে কনটেন্ট রিভিউ করো</p>
        </Link>
      </div>
    </div>
  );
}