import { Link } from "react-router-dom";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useDeactivatePlan, usePlansAdmin } from "@/hooks/admin/usePlansAdmin";
import { formatPrice } from "@/lib/utils";

export default function PlansIndexPage() {
  const { data: plans, isLoading, isError } = usePlansAdmin();
  const deactivateMutation = useDeactivatePlan();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <div className="admin-index-header">
        <h2>প্ল্যান ম্যানেজমেন্ট</h2>
        <Link to="/admin/plans/new" className="btn-primary">
          + নতুন প্ল্যান
        </Link>
      </div>

      <table className="admin-table">
        <thead>
          <tr>
            <th>নাম</th>
            <th>Slug</th>
            <th>দাম</th>
            <th>সাইকেল</th>
            <th>ফিচার</th>
            <th>স্ট্যাটাস</th>
            <th>অ্যাকশন</th>
          </tr>
        </thead>
        <tbody>
          {plans?.map((plan) => (
            <tr key={plan.id}>
              <td>{plan.name}</td>
              <td>
                <code>{plan.slug}</code>
              </td>
              <td>{formatPrice(plan.price, plan.currency)}</td>
              <td>{plan.billing_cycle}</td>
              <td>{plan.features.join(", ") || "—"}</td>
              <td>
                {/* Plan টাইপে is_active নেই এখনো frontend types-এ, backend থেকে
                    আসলেও দেখাচ্ছি না -- চাইলে types/index.ts-এ is_active যোগ করে
                    এখানে দেখাতে পারবে */}
                সক্রিয়
              </td>
              <td>
                <button
                  className="link-button admin-delete"
                  onClick={() => deactivateMutation.mutate(plan.id)}
                  disabled={deactivateMutation.isPending}
                >
                  নিষ্ক্রিয় করো
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {plans?.length === 0 && <p>এখনো কোনো প্ল্যান তৈরি করা হয়নি।</p>}
    </div>
  );
}