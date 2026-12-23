import { useState } from "react";
import "@/pages/admin/adminExtras.css"

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useCreateSyndicationPartner, useSyndicationPartners } from "@/hooks/useWireSyndication";

export default function SyndicationPartnersIndexPage() {
  const { data: partners, isLoading, isError } = useSyndicationPartners();
  const createMutation = useCreateSyndicationPartner();

  const [partnerName, setPartnerName] = useState("");
  const [delayHours, setDelayHours] = useState(0);
  const [revenueShare, setRevenueShare] = useState(10);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { partnerName, contentDelayHours: delayHours, revenueSharePercentage: revenueShare },
      { onSuccess: () => setPartnerName("") },
    );
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>সিন্ডিকেশন পার্টনার</h2>

      <form onSubmit={handleCreate} className="admin-form">
        <label>
          পার্টনারের নাম
          <input value={partnerName} onChange={(e) => setPartnerName(e.target.value)} required />
        </label>
        <label>
          দেরি (ঘণ্টা) — exclusivity window
          <input type="number" value={delayHours} onChange={(e) => setDelayHours(Number(e.target.value))} />
        </label>
        <label>
          রেভিনিউ শেয়ার (%)
          <input
            type="number"
            value={revenueShare}
            onChange={(e) => setRevenueShare(Number(e.target.value))}
          />
        </label>
        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "+ পার্টনার যোগ করো"}
        </button>
      </form>

      <table className="admin-table">
        <thead>
          <tr>
            <th>নাম</th>
            <th>দেরি</th>
            <th>রেভিনিউ শেয়ার</th>
            <th>API Key</th>
          </tr>
        </thead>
        <tbody>
          {partners?.map((p) => (
            <tr key={p.id}>
              <td>{p.partner_name}</td>
              <td>{p.content_delay_hours} ঘণ্টা</td>
              <td>{p.revenue_share_percentage}%</td>
              <td>
                <code>{p.api_key.slice(0, 16)}...</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {partners?.length === 0 && <p>এখনো কোনো পার্টনার তৈরি করা হয়নি।</p>}
    </div>
  );
}