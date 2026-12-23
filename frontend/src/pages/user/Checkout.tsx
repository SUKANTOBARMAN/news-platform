import { Link } from "react-router-dom";
import "@/pages/public/billing.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useCancelSubscription, useMySubscription, useMyTransactions } from "@/hooks/useBilling";
import { formatDate, formatPrice } from "@/lib/utils";

export default function CheckoutPage() {
  const { data: subscription, isLoading, isError } = useMySubscription();
  const { data: transactions } = useMyTransactions();
  const cancelMutation = useCancelSubscription();

  if (isLoading) return <Loading />;

  if (isError || !subscription) {
    return (
      <div>
        <ErrorMessage message="কোনো সক্রিয় সাবস্ক্রিপশন পাওয়া যায়নি।" />
        <p>
          <Link to="/subscribe">প্ল্যান দেখো ও সাবস্ক্রাইব করো</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="checkout-page">
      <h2>আমার সাবস্ক্রিপশন</h2>

      <div className="subscription-summary">
        <div className="summary-row">
          <span>প্ল্যান</span>
          <strong>{subscription.plan.name}</strong>
        </div>
        <div className="summary-row">
          <span>স্ট্যাটাস</span>
          <strong className={`status-${subscription.status}`}>{subscription.status}</strong>
        </div>
        <div className="summary-row">
          <span>দাম</span>
          <strong>{formatPrice(subscription.plan.price, subscription.plan.currency)}</strong>
        </div>
        <div className="summary-row">
          <span>শুরু</span>
          <span>{formatDate(subscription.starts_at)}</span>
        </div>
        <div className="summary-row">
          <span>মেয়াদ শেষ</span>
          <span>{formatDate(subscription.ends_at)}</span>
        </div>
      </div>

      {subscription.status === "active" && (
        <button
          className="btn-danger"
          onClick={() => cancelMutation.mutate()}
          disabled={cancelMutation.isPending}
        >
          {cancelMutation.isPending ? "বাতিল হচ্ছে..." : "সাবস্ক্রিপশন বাতিল করো"}
        </button>
      )}

      {cancelMutation.isSuccess && <p className="info-banner">সাবস্ক্রিপশন সফলভাবে বাতিল হয়েছে।</p>}

      <h3>পেমেন্ট হিস্ট্রি</h3>
      <table className="transactions-table">
        <thead>
          <tr>
            <th>রেফারেন্স</th>
            <th>পরিমাণ</th>
            <th>গেটওয়ে</th>
            <th>স্ট্যাটাস</th>
            <th>তারিখ</th>
          </tr>
        </thead>
        <tbody>
          {transactions?.map((txn) => (
            <tr key={txn.id}>
              <td>{txn.transaction_ref}</td>
              <td>{formatPrice(txn.amount, txn.currency)}</td>
              <td>{txn.payment_gateway}</td>
              <td>{txn.status}</td>
              <td>{formatDate(txn.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {transactions?.length === 0 && <p>এখনো কোনো লেনদেন নেই।</p>}
    </div>
  );
}