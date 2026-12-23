import { Link } from "react-router-dom";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useMyClassifiedAds } from "@/hooks/useClassifieds";
import { formatDate, formatPrice } from "@/lib/utils";

export default function MyClassifiedAdsPage() {
  const { data: ads, isLoading, isError } = useMyClassifiedAds();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage message="দেখতে লগইন করতে হবে।" />;

  return (
    <div>
      <div className="admin-index-header">
        <h2>আমার বিজ্ঞাপন</h2>
        <Link to="/classifieds/new" className="btn-primary">
          + নতুন বিজ্ঞাপন
        </Link>
      </div>

      <table className="admin-table">
        <thead>
          <tr>
            <th>শিরোনাম</th>
            <th>দাম</th>
            <th>স্ট্যাটাস</th>
            <th>ভিউ</th>
            <th>তারিখ</th>
          </tr>
        </thead>
        <tbody>
          {ads?.map((ad) => (
            <tr key={ad.id}>
              <td>
                <Link to={`/classifieds/${ad.id}`}>{ad.title}</Link>
              </td>
              <td>{ad.price !== null ? formatPrice(ad.price) : "—"}</td>
              <td>
                <span className={`badge-status status-${ad.status === "active" ? "resolved" : "open"}`}>
                  {ad.status}
                </span>
              </td>
              <td>{ad.views_count}</td>
              <td>{formatDate(ad.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {ads?.length === 0 && <p>এখনো কোনো বিজ্ঞাপন পোস্ট করোনি।</p>}
    </div>
  );
}