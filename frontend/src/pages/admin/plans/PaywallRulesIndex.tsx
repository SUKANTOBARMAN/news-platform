import { useState } from "react";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useCreatePaywallRule, usePaywallRules, useTogglePaywallRule } from "@/hooks/admin/usePlansAdmin";

export default function PaywallRulesIndexPage() {
  const { data: rules, isLoading, isError } = usePaywallRules();
  const createMutation = useCreatePaywallRule();
  const toggleMutation = useTogglePaywallRule();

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
        },
      },
    );
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>পেওয়াল রুল</h2>
      <p className="page-description">
        নির্দিষ্ট শর্তে (ক্যাটাগরি/লোকেল) আলাদা ফ্রি-আর্টিকেল লিমিট সেট করো —
        সর্বোচ্চ priority-র সক্রিয় রুল আগে চেক হয়।
      </p>

      <form onSubmit={handleCreate} className="admin-form">
        <label>
          রুলের নাম
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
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
            <input
              value={conditionValue}
              onChange={(e) => setConditionValue(e.target.value)}
              placeholder="যেমন: en অথবা 5"
            />
          </label>
        </div>
        <label>
          ফ্রি আর্টিকেল লিমিট (override)
          <input
            type="number"
            value={freeOverride}
            onChange={(e) => setFreeOverride(e.target.value)}
          />
        </label>
        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "+ রুল তৈরি করো"}
        </button>
      </form>

      <table className="admin-table">
        <thead>
          <tr>
            <th>নাম</th>
            <th>শর্ত</th>
            <th>ফ্রি লিমিট</th>
            <th>স্ট্যাটাস</th>
            <th>অ্যাকশন</th>
          </tr>
        </thead>
        <tbody>
          {rules?.map((rule) => (
            <tr key={rule.id}>
              <td>{rule.title}</td>
              <td>
                <code>{JSON.stringify(rule.condition_logic)}</code>
              </td>
              <td>{rule.free_articles_override ?? "—"}</td>
              <td>{rule.is_active ? "সক্রিয়" : "নিষ্ক্রিয়"}</td>
              <td>
                <button
                  className="link-button"
                  onClick={() => toggleMutation.mutate(rule.id)}
                  disabled={toggleMutation.isPending}
                >
                  টগল করো
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rules?.length === 0 && <p>এখনো কোনো রুল তৈরি করা হয়নি।</p>}
    </div>
  );
}