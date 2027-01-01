import { useState } from "react";

import AdminDrawer from "@/components/admin/AdminDrawer";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useToast } from "@/components/common/UiFeedback";
import { useCreateSyndicationPartner, useSyndicationPartners } from "@/hooks/useWireSyndication";

function maskKey(key: string) {
  return `${key.slice(0, 8)}••••••••${key.slice(-4)}`;
}

export default function SyndicationPartnersIndexPage() {
  const { data: partners, isLoading, isError, refetch } = useSyndicationPartners();
  const createMutation = useCreateSyndicationPartner();
  const toast = useToast();

  const [drawer, setDrawer] = useState(false);
  const [partnerName, setPartnerName] = useState("");
  const [delayHours, setDelayHours] = useState(0);
  const [revenueShare, setRevenueShare] = useState(10);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { partnerName, contentDelayHours: delayHours, revenueSharePercentage: revenueShare },
      {
        onSuccess: () => {
          setPartnerName("");
          setDrawer(false);
          toast.success("পার্টনার যোগ হয়েছে");
        },
      },
    );
  }

  async function copy(key: string) {
    try {
      await navigator.clipboard.writeText(key);
      toast.success("API কী কপি হয়েছে");
    } catch {
      toast.error("কপি করা যায়নি");
    }
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const list = partners ?? [];

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            সিন্ডিকেশন পার্টনার<span className="count">{list.length.toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>যাদের কাছে আপনার লেখা কিছু দেরিতে ও আয়ের ভাগে দেওয়া হয় — API কী দিয়ে তারা লেখা নেয়</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setDrawer(true)}>
          + পার্টনার
        </button>
      </div>

      {list.length === 0 ? (
        <EmptyState title="কোনো পার্টনার নেই" hint="প্রথম পার্টনার যোগ করুন।" />
      ) : (
        <div className="data-box">
          <table className="admin-table dt">
            <thead>
              <tr>
                <th>পার্টনার</th>
                <th>API কী</th>
                <th>দেরি</th>
                <th>আয়ের ভাগ</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="cell-stack">
                      <b>{p.partner_name}</b>
                    </div>
                  </td>
                  <td>
                    <div className="key-cell">
                      <span className="code-pill">{maskKey(p.api_key)}</span>
                      <button type="button" className="icon-btn" title="কপি" aria-label="API কী কপি করুন" onClick={() => copy(p.api_key)}>
                        ⧉
                      </button>
                    </div>
                  </td>
                  <td className="cell-num">{p.content_delay_hours === 0 ? "তৎক্ষণাৎ" : `${p.content_delay_hours.toLocaleString("bn-BD")} ঘণ্টা`}</td>
                  <td className="cell-num">{Number(p.revenue_share_percentage).toLocaleString("bn-BD")}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminDrawer open={drawer} title="নতুন সিন্ডিকেশন পার্টনার" onClose={() => setDrawer(false)}>
        <form onSubmit={handleCreate} className="admin-form">
          <label>
            পার্টনারের নাম
            <input value={partnerName} onChange={(e) => setPartnerName(e.target.value)} required />
          </label>
          <label>
            দেরি (ঘণ্টা)
            <input type="number" min={0} value={delayHours} onChange={(e) => setDelayHours(Number(e.target.value))} />
            <small className="field-hint">প্রকাশের এতক্ষণ পরে পার্টনার লেখাটি পাবে</small>
          </label>
          <label>
            আয়ের ভাগ (%)
            <input type="number" min={0} max={100} value={revenueShare} onChange={(e) => setRevenueShare(Number(e.target.value))} />
          </label>
          <div className="drawer-actions">
            <button type="button" className="btn-secondary" onClick={() => setDrawer(false)}>
              বাতিল
            </button>
            <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
              {createMutation.isPending ? "যোগ হচ্ছে..." : "পার্টনার যোগ করুন"}
            </button>
          </div>
        </form>
      </AdminDrawer>
    </div>
  );
}
