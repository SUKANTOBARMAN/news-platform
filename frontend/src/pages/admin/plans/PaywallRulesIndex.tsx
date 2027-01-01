import { useState } from "react";

import AdminDrawer from "@/components/admin/AdminDrawer";
import RowActions from "@/components/admin/RowActions";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useToast } from "@/components/common/UiFeedback";
import { useCreatePaywallRule, usePaywallRules, useTogglePaywallRule } from "@/hooks/admin/usePlansAdmin";
import { describeCondition } from "@/lib/labels";

export default function PaywallRulesIndexPage() {
  const { data: rules, isLoading, isError, refetch } = usePaywallRules();
  const createMutation = useCreatePaywallRule();
  const toggleMutation = useTogglePaywallRule();
  const toast = useToast();

  const [drawer, setDrawer] = useState(false);
  const [title, setTitle] = useState("");
  const [conditionKey, setConditionKey] = useState("locale");
  const [conditionValue, setConditionValue] = useState("");
  const [freeOverride, setFreeOverride] = useState("");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      {
        title,
        condition_logic: conditionValue ? { [conditionKey]: conditionValue } : {},
        free_articles_override: freeOverride ? Number(freeOverride) : undefined,
      },
      {
        onSuccess: () => {
          setTitle("");
          setConditionValue("");
          setFreeOverride("");
          setDrawer(false);
          toast.success("রুল তৈরি হয়েছে");
        },
      },
    );
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const list = (rules ?? []).slice().sort((a, b) => b.priority - a.priority);

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            পেওয়াল রুল<span className="count">{list.length.toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>কোন পাঠক কতটি লেখা ফ্রি পড়বে — সর্বোচ্চ priority-র সক্রিয় রুল আগে চেক হয়</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setDrawer(true)}>
          + নতুন রুল
        </button>
      </div>

      {list.length === 0 ? (
        <EmptyState title="এখনো কোনো রুল নেই" hint="প্রথম রুল যোগ করলে এখানে দেখা যাবে।" />
      ) : (
        <div className="data-box">
          <table className="admin-table dt">
            <thead>
              <tr>
                <th style={{ width: 70 }}>ক্রম</th>
                <th>রুল</th>
                <th>ফ্রি সীমা</th>
                <th>স্ট্যাটাস</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((rule, i) => (
                <tr key={rule.id}>
                  <td>
                    <span className="rank-no">{(i + 1).toLocaleString("bn-BD")}</span>
                  </td>
                  <td>
<div className="cell-stack">
                    <b>{rule.title}</b>
                    <small>শর্ত: {describeCondition(rule.condition_logic)}</small>
                  </div>
</td>
                  <td className="cell-num">
                    {rule.free_articles_override === null ? "—" : rule.free_articles_override === 0 ? "ফ্রি নেই" : `মাসে ${rule.free_articles_override.toLocaleString("bn-BD")}টি ফ্রি`}
                  </td>
                  <td>
                    <span className={`st-badge ${rule.is_active ? "is-ok" : ""}`}>{rule.is_active ? "সক্রিয়" : "নিষ্ক্রিয়"}</span>
                  </td>
                  <td>
                    <RowActions
                      menu={[
                        {
                          label: rule.is_active ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন",
                          onClick: () => toggleMutation.mutate(rule.id),
                          disabled: toggleMutation.isPending,
                        },
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminDrawer open={drawer} title="নতুন পেওয়াল রুল" onClose={() => setDrawer(false)}>
        <form onSubmit={handleCreate} className="admin-form">
          <label>
            রুলের নাম
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="যেমন: ইংরেজি পাঠক" required />
          </label>
          <div className="dimension-row">
            <label>
              শর্তের ধরন
              <select value={conditionKey} onChange={(e) => setConditionKey(e.target.value)}>
                <option value="locale">লোকেল</option>
                <option value="category_id">ক্যাটাগরি ID</option>
              </select>
            </label>
            <label>
              শর্তের মান
              <input value={conditionValue} onChange={(e) => setConditionValue(e.target.value)} placeholder="যেমন: en অথবা 5" />
            </label>
          </div>
          <label>
            ফ্রি আর্টিকেল লিমিট
            <input type="number" value={freeOverride} onChange={(e) => setFreeOverride(e.target.value)} />
            <small className="field-hint">এই শর্ত মিললে মাসে এতগুলো লেখা ফ্রি</small>
          </label>
          {createMutation.isError && <p className="form-error">তৈরি করা যায়নি।</p>}
          <div className="drawer-actions">
            <button type="button" className="btn-secondary" onClick={() => setDrawer(false)}>
              বাতিল
            </button>
            <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
              {createMutation.isPending ? "তৈরি হচ্ছে..." : "রুল তৈরি করুন"}
            </button>
          </div>
        </form>
      </AdminDrawer>
    </div>
  );
}
