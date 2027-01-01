import { useState } from "react";
import { Link } from "react-router-dom";
import "@/pages/admin/adminExtras.css"

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useGenerateSnapshots, useTopArticlesByRevenue } from "@/hooks/admin/useRevenueAdmin";
import { formatPrice } from "@/lib/utils";

const DAY_RANGES = [7, 30, 90];

export default function RevenueDashboardPage() {
  const [days, setDays] = useState(30);
  const { data: topArticles, isLoading, isError } = useTopArticlesByRevenue(days);
  const generateMutation = useGenerateSnapshots();

  const [snapshotDate, setSnapshotDate] = useState(new Date().toISOString().split("T")[0]);

  function handleGenerateSnapshots(e: React.FormEvent) {
    e.preventDefault();
    generateMutation.mutate(snapshotDate);
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  const totalRevenue = topArticles?.reduce((sum, a) => sum + a.total_revenue, 0) ?? 0;
  const totalConversions = topArticles?.reduce((sum, a) => sum + a.conversions, 0) ?? 0;
  const maxRevenue = Math.max(...(topArticles?.map((a) => a.total_revenue) ?? [1]), 1);

  return (
    <div className="revenue-dashboard">
      <h2>রেভিনিউ ড্যাশবোর্ড</h2>

      <div className="filter-tabs">
        {DAY_RANGES.map((d) => (
          <button
            key={d}
            className={`filter-tab ${days === d ? "filter-tab-active" : ""}`}
            onClick={() => setDays(d)}
          >
            গত {d} দিন
          </button>
        ))}
      </div>

      <div className="revenue-summary-cards">
        <div className="revenue-summary-card">
          <span className="summary-label">মোট আর্টিকেল-অ্যাট্রিবিউটেড রেভিনিউ</span>
          <span className="summary-value">{formatPrice(totalRevenue)}</span>
        </div>
        <div className="revenue-summary-card">
          <span className="summary-label">মোট কনভার্সন</span>
          <span className="summary-value">{totalConversions}</span>
        </div>
      </div>

      <h3>টপ আর্টিকেল রেভিনিউ অনুযায়ী</h3>
      <div className="revenue-bar-chart">
        {topArticles?.map((article) => (
          <div key={article.article_id} className="revenue-bar-row">
            <Link to={`/admin/revenue/articles/${article.article_id}/snapshots`} className="revenue-bar-label">
              {article.headline}
            </Link>
            <div className="revenue-bar-track">
              <div
                className="revenue-bar-fill"
                style={{ width: `${(article.total_revenue / maxRevenue) * 100}%` }}
              />
            </div>
            <div className="revenue-bar-stats">
              <span>{formatPrice(article.total_revenue)}</span>
              <span className="revenue-bar-conversions">{article.conversions}টা কনভার্সন</span>
            </div>
          </div>
        ))}
      </div>

      {topArticles?.length === 0 && (
        <p>এই সময়সীমায় কোনো আর্টিকেল-অ্যাট্রিবিউটেড রেভিনিউ পাওয়া যায়নি।</p>
      )}

      <div className="snapshot-generator">
        <h3>দৈনিক স্ন্যাপশট জেনারেট করো</h3>
        <p className="admin-hint">
          নির্দিষ্ট তারিখের read_histories থেকে agregate করে content_performance_snapshots টেবিলে
          রেকর্ড তৈরি করে (বাস্তব প্রোডাকশনে এটা প্রতিদিন রাতে scheduled job হিসেবে অটো-চলে)।
        </p>
        <form onSubmit={handleGenerateSnapshots} className="inline-create-form">
          <input
            type="date"
            value={snapshotDate}
            onChange={(e) => setSnapshotDate(e.target.value)}
            required
          />
          <button type="submit" className="btn-primary" disabled={generateMutation.isPending}>
            {generateMutation.isPending ? "জেনারেট হচ্ছে..." : "স্ন্যাপশট জেনারেট করো"}
          </button>
        </form>

        {generateMutation.isSuccess && (
          <p className="info-banner">
            {generateMutation.data.length}টা আর্টিকেলের স্ন্যাপশট তৈরি হয়েছে।
          </p>
        )}
      </div>
    </div>
  );
}