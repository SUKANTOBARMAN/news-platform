import { Link, useParams } from "react-router-dom";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useSnapshots } from "@/hooks/admin/useRevenueAdmin";
import { formatDate, formatPrice } from "@/lib/utils";
import "@/pages/admin/adminExtras.css"

export default function ArticleSnapshotsPage() {
  const { articleId } = useParams<{ articleId: string }>();
  const { data: snapshots, isLoading, isError } = useSnapshots(Number(articleId));

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  const maxViews = Math.max(...(snapshots?.map((s) => s.total_views) ?? [1]), 1);

  return (
    <div className="admin-index-page">
      <div className="admin-form-header">
        <h2>আর্টিকেল #{articleId} — দৈনিক পারফরম্যান্স</h2>
        <Link to="/admin/revenue">← ড্যাশবোর্ডে ফিরে যাও</Link>
      </div>

      {snapshots?.length === 0 && (
        <p>
          এই আর্টিকেলের জন্য এখনো কোনো স্ন্যাপশট জেনারেট করা হয়নি — ড্যাশবোর্ড থেকে
          "স্ন্যাপশট জেনারেট করো" ব্যবহার করো।
        </p>
      )}

      <div className="snapshot-chart">
        {snapshots?.map((snapshot) => (
          <div key={snapshot.id} className="snapshot-row">
            <span className="snapshot-date">{formatDate(snapshot.snapshot_date)}</span>
            <div className="snapshot-bar-track">
              <div
                className="snapshot-bar-fill"
                style={{ width: `${(snapshot.total_views / maxViews) * 100}%` }}
              />
            </div>
            <span className="snapshot-views">{snapshot.total_views} ভিউ</span>
            <span className="snapshot-unique">{snapshot.unique_views} ইউনিক</span>
          </div>
        ))}
      </div>

      <table className="admin-table">
        <thead>
          <tr>
            <th>তারিখ</th>
            <th>মোট ভিউ</th>
            <th>ইউনিক ভিউ</th>
            <th>সাবস্ক্রিপশন অ্যাট্রিবিউটেড</th>
            <th>বিজ্ঞাপন রেভিনিউ</th>
          </tr>
        </thead>
        <tbody>
          {snapshots?.map((snapshot) => (
            <tr key={snapshot.id}>
              <td>{formatDate(snapshot.snapshot_date)}</td>
              <td>{snapshot.total_views}</td>
              <td>{snapshot.unique_views}</td>
              <td>{snapshot.subscriptions_attributed}</td>
              <td>{formatPrice(snapshot.ad_revenue_earned)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}