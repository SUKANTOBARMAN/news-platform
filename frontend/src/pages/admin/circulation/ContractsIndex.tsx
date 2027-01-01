import { useState } from "react";
import { Link } from "react-router-dom";

import AdminDrawer from "@/components/admin/AdminDrawer";
import StatusBadge from "@/components/admin/StatusBadge";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useToast } from "@/components/common/UiFeedback";
import { useContracts, useCreateContract } from "@/hooks/admin/useCirculationAdmin";
import { useAllUsers } from "@/hooks/admin/useUsersAdmin";
import { formatPrice } from "@/lib/utils";

const PAYMENT_TYPES = [
  { value: "per_word", label: "শব্দ-প্রতি" },
  { value: "per_article", label: "আর্টিকেল-প্রতি" },
  { value: "per_photo", label: "ছবি-প্রতি" },
  { value: "per_video", label: "ভিডিও-প্রতি" },
  { value: "monthly_retainer", label: "মাসিক রিটেইনার" },
];

export default function ContractsIndexPage() {
  const { data: contracts, isLoading, isError, refetch } = useContracts();
  const { data: users } = useAllUsers();
  const createMutation = useCreateContract();
  const toast = useToast();

  const [drawer, setDrawer] = useState(false);
  const [userId, setUserId] = useState(0);
  const [paymentType, setPaymentType] = useState("per_article");
  const [rateAmount, setRateAmount] = useState("");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { userId, paymentType, rateAmount: Number(rateAmount) },
      {
        onSuccess: () => {
          setUserId(0);
          setRateAmount("");
          setDrawer(false);
          toast.success("চুক্তি তৈরি হয়েছে");
        },
      },
    );
  }

  function getUserName(id: number) {
    const user = users?.find((u) => u.id === id);
    return user ? `${user.first_name} ${user.last_name}` : `ইউজার #${id}`;
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const list = contracts ?? [];

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            ফ্রিল্যান্সার চুক্তি<span className="count">{list.length.toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>কার কাজের কত রেট — এই রেট থেকেই ইনভয়েস হিসাব হয়</p>
        </div>
        <div className="head-actions">
          <Link to="/admin/circulation/invoices/new" className="btn-secondary">
            ইনভয়েস তৈরি
          </Link>
          <button type="button" className="btn-primary" onClick={() => setDrawer(true)}>
            + নতুন চুক্তি
          </button>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState title="এখনো কোনো চুক্তি নেই" hint="প্রথম ফ্রিল্যান্সার চুক্তি যোগ করুন।" />
      ) : (
        <div className="data-box">
          <table className="admin-table dt">
            <thead>
              <tr>
                <th>ফ্রিল্যান্সার</th>
                <th>পেমেন্টের ধরন</th>
                <th>রেট</th>
                <th>স্ট্যাটাস</th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div className="cell-stack">
                      <b>{getUserName(c.user_id)}</b>
                    </div>
                  </td>
                  <td>{PAYMENT_TYPES.find((t) => t.value === c.payment_type)?.label ?? c.payment_type}</td>
                  <td className="cell-num">{formatPrice(c.rate_amount, c.currency)}</td>
                  <td>
                    <StatusBadge status={c.is_active ? "active" : "inactive"} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminDrawer open={drawer} title="নতুন চুক্তি" onClose={() => setDrawer(false)}>
        <form onSubmit={handleCreate} className="admin-form">
          <label>
            ফ্রিল্যান্সার
            <select value={userId} onChange={(e) => setUserId(Number(e.target.value))} required>
              <option value={0}>বেছে নিন…</option>
              {users?.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.first_name} {u.last_name} ({u.email})
                </option>
              ))}
            </select>
          </label>
          <label>
            পেমেন্টের ধরন
            <select value={paymentType} onChange={(e) => setPaymentType(e.target.value)}>
              {PAYMENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            রেট (টাকা)
            <input type="number" min={0} value={rateAmount} onChange={(e) => setRateAmount(e.target.value)} required />
          </label>
          <div className="drawer-actions">
            <button type="button" className="btn-secondary" onClick={() => setDrawer(false)}>
              বাতিল
            </button>
            <button type="submit" className="btn-primary" disabled={createMutation.isPending || userId === 0}>
              {createMutation.isPending ? "তৈরি হচ্ছে..." : "চুক্তি তৈরি করুন"}
            </button>
          </div>
        </form>
      </AdminDrawer>
    </div>
  );
}
