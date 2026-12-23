import { Link } from "react-router-dom";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useAdCampaigns, useRecordSpend } from "@/hooks/admin/useAdsAdmin";
import { formatDate, formatPrice } from "@/lib/utils";

export default function AdCampaignsIndexPage() {
  const { data: campaigns, isLoading, isError } = useAdCampaigns();
  const spendMutation = useRecordSpend();

  function handleSimulateSpend(campaignId: number) {
    const amount = window.prompt("কত টাকা খরচ যোগ করবে (সিমুলেশনের জন্য)?", "100");
    if (amount) {
      spendMutation.mutate({ campaignId, amount: Number(amount) });
    }
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <div className="admin-index-header">
        <h2>বিজ্ঞাপন ক্যাম্পেইন</h2>
        <Link to="/admin/ad-campaigns/new" className="btn-primary">
          + নতুন ক্যাম্পেইন
        </Link>
      </div>

      {spendMutation.isError && (
        <p className="form-error">খরচ যোগ করা যায়নি — বাজেট অতিক্রম হয়ে যাচ্ছে।</p>
      )}

      <table className="admin-table">
        <thead>
          <tr>
            <th>শিরোনাম</th>
            <th>ক্লায়েন্ট</th>
            <th>মেয়াদ</th>
            <th>বাজেট</th>
            <th>খরচ হয়েছে</th>
            <th>অ্যাকশন</th>
          </tr>
        </thead>
        <tbody>
          {campaigns?.map((campaign) => {
            const budgetPercent = campaign.total_budget
              ? Math.min(100, Math.round((campaign.spent_amount / campaign.total_budget) * 100))
              : 0;
            return (
              <tr key={campaign.id}>
                <td>{campaign.title}</td>
                <td>{campaign.client_name}</td>
                <td>
                  {formatDate(campaign.start_date)} — {formatDate(campaign.end_date)}
                </td>
                <td>{campaign.total_budget ? formatPrice(campaign.total_budget) : "সীমাহীন"}</td>
                <td>
                  <div className="budget-bar-container">
                    <div className="budget-bar" style={{ width: `${budgetPercent}%` }} />
                  </div>
                  <span className="budget-text">
                    {formatPrice(campaign.spent_amount)}
                    {campaign.total_budget ? ` (${budgetPercent}%)` : ""}
                  </span>
                </td>
                <td>
                  <button
                    className="link-button"
                    onClick={() => handleSimulateSpend(campaign.id)}
                    disabled={spendMutation.isPending}
                  >
                    খরচ যোগ করো
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {campaigns?.length === 0 && <p>এখনো কোনো ক্যাম্পেইন তৈরি করা হয়নি।</p>}
    </div>
  );
}