import { useState } from "react";

import AdminDrawer from "@/components/admin/AdminDrawer";
import DataToolbar from "@/components/admin/DataToolbar";
import RowActions from "@/components/admin/RowActions";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { useDeactivatePlan, usePlansAdmin } from "@/hooks/admin/usePlansAdmin";
import { cycleLabel, featureLabel } from "@/lib/labels";
import { formatPrice } from "@/lib/utils";
import PlanForm from "@/pages/admin/plans/PlanForm";

export default function PlansIndexPage() {
  const { data: plans, isLoading, isError, refetch } = usePlansAdmin();
  const deactivateMutation = useDeactivatePlan();
  const confirm = useConfirm();
  const toast = useToast();
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState("");

  async function handleDeactivate(id: number, name: string) {
    const ok = await confirm({
      title: "প্ল্যান নিষ্ক্রিয় করবেন?",
      message: `"${name}" নিষ্ক্রিয় করলে নতুন গ্রাহক নিতে পারবে না; আগের গ্রাহকের মেয়াদ চলবে।`,
      confirmLabel: "নিষ্ক্রিয় করুন",
    });
    if (!ok) return;
    deactivateMutation.mutate(id, {
      onSuccess: () => toast.success("প্ল্যান নিষ্ক্রিয় হয়েছে"),
      onError: () => toast.error("নিষ্ক্রিয় করা যায়নি"),
    });
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const q = search.trim().toLowerCase();
  const list = (plans ?? []).filter((p) => !q || p.name.toLowerCase().includes(q) || p.slug.includes(q));

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            প্ল্যান ম্যানেজমেন্ট<span className="count">{(plans ?? []).length.toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>সাবস্ক্রিপশন প্ল্যান, দাম ও ফিচার</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setDrawer(true)}>
          + নতুন প্ল্যান
        </button>
      </div>

      {(plans ?? []).length === 0 ? (
        <EmptyState title="এখনো কোনো প্ল্যান নেই" hint="প্রথম প্ল্যান তৈরি করলে এখানে দেখা যাবে।" />
      ) : (
        <div className="data-box">
          <DataToolbar search={search} onSearch={setSearch} placeholder="প্ল্যানের নাম বা slug খুঁজুন…" />
          <table className="admin-table dt">
            <thead>
              <tr>
                <th>প্ল্যান</th>
                <th>দাম</th>
                <th>চক্র</th>
                <th>ফিচার</th>
                <th>স্ট্যাটাস</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((plan) => (
                <tr key={plan.id}>
                  <td>
<div className="cell-stack">
                    <b>{plan.name}</b>
                    <span className="code-pill">{plan.slug}</span>
                  </div>
</td>
                  <td className="cell-num">{formatPrice(plan.price, plan.currency)}</td>
                  <td>
                    <span className="st-badge">{cycleLabel(plan.billing_cycle)}</span>
                  </td>
                  <td>
                    {plan.features.slice(0, 2).map((f) => (
                      <span key={f} className="feat-chip">
                        {featureLabel(f)}
                      </span>
                    ))}
                    {plan.features.length > 2 && <span className="feat-chip">+{(plan.features.length - 2).toLocaleString("bn-BD")}</span>}
                    {plan.features.length === 0 && "—"}
                  </td>
                  <td>
                    <span className="st-badge is-ok">সক্রিয়</span>
                  </td>
                  <td>
                    <RowActions menu={[{ label: "নিষ্ক্রিয় করুন", danger: true, onClick: () => handleDeactivate(plan.id, plan.name), disabled: deactivateMutation.isPending }]} />
                  </td>
                </tr>
              ))}
              {list.length === 0 && (
                <tr>
                  <td colSpan={6}>কিছু পাওয়া যায়নি।</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <AdminDrawer open={drawer} title="নতুন প্ল্যান" onClose={() => setDrawer(false)}>
        <PlanForm
          onCancel={() => setDrawer(false)}
          onDone={() => {
            setDrawer(false);
            toast.success("প্ল্যান তৈরি হয়েছে");
          }}
        />
      </AdminDrawer>
    </div>
  );
}
