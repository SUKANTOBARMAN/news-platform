import { useState } from "react";
import { Link } from "react-router-dom";

import AdminDrawer from "@/components/admin/AdminDrawer";
import DataToolbar from "@/components/admin/DataToolbar";
import Pager, { usePaged } from "@/components/admin/Pager";
import RowActions from "@/components/admin/RowActions";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useToast } from "@/components/common/UiFeedback";
import { useAdCampaigns, useRecordSpend } from "@/hooks/admin/useAdsAdmin";
import { formatDate, formatPrice } from "@/lib/utils";
import type { AdCampaign } from "@/types";

type Phase = "running" | "scheduled" | "ended" | "paused";

function phaseOf(c: AdCampaign): Phase {
  if (!c.is_active) return "paused";
  const now = Date.now();
  if (new Date(c.start_date).getTime() > now) return "scheduled";
  if (new Date(c.end_date).getTime() < now) return "ended";
  return "running";
}

const PHASE_LABEL: Record<Phase, string> = { running: "চলছে", scheduled: "নির্ধারিত", ended: "শেষ", paused: "বন্ধ" };
const PHASE_CLASS: Record<Phase, string> = { running: "is-ok", scheduled: "is-warn", ended: "", paused: "is-bad" };
const bn = (n: number) => n.toLocaleString("bn-BD");

export default function AdCampaignsIndexPage() {
  const { data: campaigns, isLoading, isError, refetch } = useAdCampaigns();
  const spendMutation = useRecordSpend();
  const toast = useToast();

  const [search, setSearch] = useState("");
  const [chip, setChip] = useState("all");
  const [spendFor, setSpendFor] = useState<AdCampaign | null>(null);
  const [amount, setAmount] = useState("100");

  const all = campaigns ?? [];
  const q = search.trim().toLowerCase();
  const filtered = all.filter((c) => {
    if (chip !== "all" && phaseOf(c) !== chip) return false;
    return !q || c.title.toLowerCase().includes(q) || c.client_name.toLowerCase().includes(q);
  });
  const { slice, pagerProps } = usePaged(filtered, 10);

  function submitSpend(e: React.FormEvent) {
    e.preventDefault();
    if (!spendFor || !Number(amount)) return;
    spendMutation.mutate(
      { campaignId: spendFor.id, amount: Number(amount) },
      {
        onSuccess: () => {
          toast.success("খরচ যোগ হয়েছে");
          setSpendFor(null);
        },
        onError: () => toast.error("খরচ যোগ করা যায়নি — বাজেট অতিক্রম হয়ে যাচ্ছে"),
      },
    );
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const running = all.filter((c) => phaseOf(c) === "running").length;
  const totalBudget = all.reduce((s, c) => s + (c.total_budget ?? 0), 0);
  const totalSpent = all.reduce((s, c) => s + c.spent_amount, 0);

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            বিজ্ঞাপন ক্যাম্পেইন<span className="count">{bn(all.length)}টি</span>
          </h2>
          <p>সব ক্লায়েন্টের বিজ্ঞাপন এক জায়গায় — বাজেট, মেয়াদ ও খরচ</p>
        </div>
        <Link to="/admin/ad-campaigns/new" className="btn-primary">
          + নতুন ক্যাম্পেইন
        </Link>
      </div>

      {all.length === 0 ? (
        <EmptyState title="এখনো কোনো ক্যাম্পেইন নেই" hint="প্রথম ক্যাম্পেইন তৈরি করলে এখানে দেখা যাবে।" actionTo="/admin/ad-campaigns/new" actionLabel="+ নতুন ক্যাম্পেইন" />
      ) : (
        <>
          <div className="kpi-strip">
            <div><small>চলমান</small><b>{bn(running)}</b></div>
            <div><small>মোট বাজেট</small><b>{formatPrice(totalBudget)}</b></div>
            <div><small>খরচ হয়েছে</small><b>{formatPrice(totalSpent)}</b></div>
          </div>

          <div className="data-box">
            <DataToolbar
              search={search}
              onSearch={setSearch}
              placeholder="ক্যাম্পেইন বা ক্লায়েন্ট খুঁজুন…"
              chips={[
                { key: "all", label: "সব" },
                { key: "running", label: "চলছে" },
                { key: "scheduled", label: "নির্ধারিত" },
                { key: "ended", label: "শেষ" },
              ]}
              activeChip={chip}
              onChip={setChip}
            />
            <table className="admin-table dt">
              <thead>
                <tr>
                  <th>ক্যাম্পেইন</th>
                  <th>মেয়াদ</th>
                  <th>বাজেট</th>
                  <th>খরচ</th>
                  <th>অবস্থা</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {slice.map((c) => {
                  const pct = c.total_budget ? Math.min(100, Math.round((c.spent_amount / c.total_budget) * 100)) : 0;
                  const ph = phaseOf(c);
                  return (
                    <tr key={c.id}>
                      <td>
<div className="cell-stack">
                        <b>{c.title}</b>
                        <small>{c.client_name}</small>
                      </div>
</td>
                      <td>
                        {formatDate(c.start_date)} — {formatDate(c.end_date)}
                      </td>
                      <td className="cell-num">{c.total_budget ? formatPrice(c.total_budget) : "সীমাহীন"}</td>
                      <td style={{ minWidth: 170 }}>
                        <div className="prog-wrap">
                          <div className="prog">
                            <i style={{ width: `${pct}%` }} />
                          </div>
                          <span className="prog-note">
                            {formatPrice(c.spent_amount)}
                            {c.total_budget ? ` · ${bn(pct)}%` : ""}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className={`st-badge ${PHASE_CLASS[ph]}`}>{PHASE_LABEL[ph]}</span>
                      </td>
                      <td>
                        <RowActions menu={[{ label: "খরচ যোগ করুন", onClick: () => { setAmount("100"); setSpendFor(c); } }]} />
                      </td>
                    </tr>
                  );
                })}
                {slice.length === 0 && (
                  <tr>
                    <td colSpan={6}>কিছু পাওয়া যায়নি।</td>
                  </tr>
                )}
              </tbody>
            </table>
            <Pager {...pagerProps} />
          </div>
        </>
      )}

      <AdminDrawer open={!!spendFor} title="খরচ যোগ করুন" onClose={() => setSpendFor(null)}>
        {spendFor && (
          <form onSubmit={submitSpend} className="admin-form">
            <p style={{ margin: 0 }}>
              <b>{spendFor.title}</b> — {spendFor.client_name}
            </p>
            <label>
              কত টাকা খরচ যোগ হবে
              <input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} required autoFocus />
              <small className="field-hint">এটি সিমুলেশন — আসল ইম্প্রেশন থেকেও খরচ জমা হয়।</small>
            </label>
            <div className="drawer-actions">
              <button type="button" className="btn-secondary" onClick={() => setSpendFor(null)}>
                বাতিল
              </button>
              <button type="submit" className="btn-primary" disabled={spendMutation.isPending}>
                {spendMutation.isPending ? "যোগ হচ্ছে..." : "খরচ যোগ করুন"}
              </button>
            </div>
          </form>
        )}
      </AdminDrawer>
    </div>
  );
}
