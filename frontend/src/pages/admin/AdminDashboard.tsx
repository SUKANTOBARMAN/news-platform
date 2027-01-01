import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { getDashboardSummary } from "@/api/dashboard";

const BN = new Intl.NumberFormat("bn-BD");
const bn = (n: number) => BN.format(n);

function ago(iso: string): string {
  // সার্ভার UTC সময় দেয় (timezone ছাড়া) — তাই শেষে Z বসানো হলো
  const t = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + "Z").getTime();
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return "এইমাত্র";
  if (m < 60) return `${bn(m)} মিনিট আগে`;
  const h = Math.round(m / 60);
  if (h < 24) return `${bn(h)} ঘণ্টা আগে`;
  return `${bn(Math.round(h / 24))} দিন আগে`;
}

const STATUS_LABEL: Record<string, string> = { in_review: "রিভিউতে", fact_checking: "ফ্যাক্ট-চেক" };

const SHORTCUTS = [
  { to: "/admin/users", title: "ইউজার", text: "ইউজার তালিকা, রোল অ্যাসাইনমেন্ট" },
  { to: "/admin/categories", title: "ক্যাটাগরি", text: "ক্যাটাগরি তৈরি ও এডিট" },
  { to: "/admin/plans", title: "প্ল্যান", text: "সাবস্ক্রিপশন প্ল্যান" },
  { to: "/admin/revenue", title: "রেভিনিউ", text: "টপ আর্টিকেল ও পারফরম্যান্স" },
  { to: "/admin/ad-campaigns", title: "বিজ্ঞাপন", text: "ক্যাম্পেইন ও জোন" },
  { to: "/admin/tickets", title: "সাপোর্ট টিকেট", text: "কাস্টমার সাপোর্ট" },
  { to: "/admin/settings", title: "সাইট সেটিংস", text: "নাম, ট্যাগলাইন, কনফিগ" },
  { to: "/admin/activity-logs", title: "অ্যাক্টিভিটি লগ", text: "কে কী করেছে" },
];

export default function AdminDashboardPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-dashboard-summary"],
    queryFn: getDashboardSummary,
    refetchInterval: 60_000,
  });

  const today = new Date().toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric", weekday: "long" });
  const v = (n: number | undefined) => (isLoading ? "…" : isError || n === undefined ? "—" : bn(n));

  return (
    <div>
      <div className="dash-head">
        <div>
          <h2>ড্যাশবোর্ড</h2>
          <p className="dash-date">{today}</p>
        </div>
        <Link to="/editorial/articles/new" className="dash-new">+ নতুন আর্টিকেল</Link>
      </div>

      <div className="dash-stats">
        <div className="dash-stat">
          <div className="dash-stat-label">আজকের পাঠ</div>
          <div className="dash-stat-value">{v(data?.readers_today)}</div>
          <div className="dash-stat-note">আজ রেকর্ড হওয়া আর্টিকেল-পড়া</div>
        </div>
        <div className="dash-stat">
          <div className="dash-stat-label">আজ প্রকাশিত</div>
          <div className="dash-stat-value">{v(data?.published_today)}</div>
          <div className="dash-stat-note">আজ পাবলিশ হওয়া আর্টিকেল</div>
        </div>
        <div className={`dash-stat ${data && data.in_review > 0 ? "is-alert" : ""}`}>
          <div className="dash-stat-label">রিভিউয়ের অপেক্ষায়</div>
          <div className="dash-stat-value">{v(data?.in_review)}</div>
          <div className="dash-stat-note">রিভিউ ও ফ্যাক্ট-চেক মিলিয়ে</div>
        </div>
        <div className="dash-stat">
          <div className="dash-stat-label">নতুন সাবস্ক্রাইবার</div>
          <div className="dash-stat-value">{v(data?.new_subscribers_7d)}</div>
          <div className="dash-stat-note">গত ৭ দিনে</div>
        </div>
      </div>

      <div className="dash-cols">
        <section className="dash-card">
          <div className="dash-card-head">
            <h3>রিভিউ কিউ</h3>
            <Link to="/editorial/review-queue">সব দেখুন →</Link>
          </div>
          {!data?.queue.length ? (
            <div className="dash-empty">{isLoading ? "লোড হচ্ছে…" : "রিভিউয়ের অপেক্ষায় কোনো আর্টিকেল নেই।"}</div>
          ) : (
            data.queue.map((a) => (
              <Link key={a.id} to="/editorial/review-queue" className="dash-row">
                <div className="dash-row-main">
                  <div className="dash-row-title">{a.headline}</div>
                  <div className="dash-row-sub">{a.byline ?? "লেখক অনির্ধারিত"} · {ago(a.created_at)}</div>
                </div>
                <span className={`dash-badge ${a.status === "fact_checking" ? "is-factcheck" : ""}`}>{STATUS_LABEL[a.status] ?? a.status}</span>
              </Link>
            ))
          )}
        </section>

        <section className="dash-card">
          <div className="dash-card-head">
            <h3>সাম্প্রতিক কার্যক্রম</h3>
            <Link to="/admin/activity-logs">সব লগ →</Link>
          </div>
          {!data?.activity.length ? (
            <div className="dash-empty">{isLoading ? "লোড হচ্ছে…" : "এখনো কোনো কার্যক্রম নেই।"}</div>
          ) : (
            data.activity.map((l) => (
              <div key={l.id} className="dash-act">
                <span className="dash-dot" aria-hidden />
                <div>
                  <div>{l.action} · {l.entity_type} #{bn(l.entity_id)}</div>
                  <div className="dash-row-sub">{ago(l.created_at)}</div>
                </div>
              </div>
            ))
          )}
        </section>
      </div>

      <div className="dash-links">
        {SHORTCUTS.map((s) => (
          <Link key={s.to} to={s.to} className="dash-link">
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
