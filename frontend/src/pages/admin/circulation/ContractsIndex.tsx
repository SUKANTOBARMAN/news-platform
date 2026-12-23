import { useState } from "react";
import { Link } from "react-router-dom";
import "@/pages/admin/adminExtras.css"

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useAllUsers } from "@/hooks/admin/useUsersAdmin";
import { useContracts, useCreateContract } from "@/hooks/admin/useCirculationAdmin";
import { formatPrice } from "@/lib/utils";

const PAYMENT_TYPES = [
  { value: "per_word", label: "শব্দ-প্রতি" },
  { value: "per_article", label: "আর্টিকেল-প্রতি" },
  { value: "per_photo", label: "ছবি-প্রতি" },
  { value: "per_video", label: "ভিডিও-প্রতি" },
  { value: "monthly_retainer", label: "মাসিক রিটেইনার" },
];

export default function ContractsIndexPage() {
  const { data: contracts, isLoading, isError } = useContracts();
  const { data: users } = useAllUsers();
  const createMutation = useCreateContract();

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
        },
      },
    );
  }

  function getUserName(id: number) {
    const user = users?.find((u) => u.id === id);
    return user ? `${user.first_name} ${user.last_name}` : `User #${id}`;
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <div className="admin-index-header">
        <h2>ফ্রিল্যান্সার চুক্তি</h2>
        <Link to="/admin/circulation/invoices/new" className="btn-primary">
          + ইনভয়েস তৈরি করো
        </Link>
      </div>

      <form onSubmit={handleCreate} className="admin-form">
        <h4>নতুন চুক্তি</h4>
        <label>
          ফ্রিল্যান্সার
          <select value={userId} onChange={(e) => setUserId(Number(e.target.value))} required>
            <option value={0}>-- বেছে নাও --</option>
            {users?.map((u) => (
              <option key={u.id} value={u.id}>
                {u.first_name} {u.last_name} ({u.email})
              </option>
            ))}
          </select>
        </label>
        <label>
          পেমেন্ট টাইপ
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
          <input
            type="number"
            value={rateAmount}
            onChange={(e) => setRateAmount(e.target.value)}
            required
          />
        </label>
        <button
          type="submit"
          className="btn-primary"
          disabled={createMutation.isPending || userId === 0}
        >
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "চুক্তি তৈরি করো"}
        </button>
      </form>

      <table className="admin-table">
        <thead>
          <tr>
            <th>ফ্রিল্যান্সার</th>
            <th>পেমেন্ট টাইপ</th>
            <th>রেট</th>
            <th>স্ট্যাটাস</th>
          </tr>
        </thead>
        <tbody>
          {contracts?.map((contract) => (
            <tr key={contract.id}>
              <td>{getUserName(contract.user_id)}</td>
              <td>{PAYMENT_TYPES.find((t) => t.value === contract.payment_type)?.label}</td>
              <td>{formatPrice(contract.rate_amount, contract.currency)}</td>
              <td>{contract.is_active ? "সক্রিয়" : "নিষ্ক্রিয়"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {contracts?.length === 0 && <p>এখনো কোনো চুক্তি তৈরি করা হয়নি।</p>}
    </div>
  );
}