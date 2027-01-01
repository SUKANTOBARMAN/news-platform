import { useState } from "react";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useAllFlags, useCreateFlag, useUpdateFlag } from "@/hooks/admin/useFeatureFlagsAdmin";

export default function FeatureFlagsIndexPage() {
  const { data: flags, isLoading, isError } = useAllFlags();
  const createMutation = useCreateFlag();
  const updateMutation = useUpdateFlag();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { name, description: description || undefined, is_enabled: false, rollout_percentage: 0 },
      {
        onSuccess: () => {
          setName("");
          setDescription("");
        },
      },
    );
  }

  function handleToggle(flagId: number, currentState: boolean) {
    updateMutation.mutate({ flagId, payload: { is_enabled: !currentState } });
  }

  function handleRolloutChange(flagId: number, percentage: number) {
    updateMutation.mutate({ flagId, payload: { rollout_percentage: percentage } });
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>ফিচার ফ্ল্যাগ</h2>
      <p className="page-description">
        কোড ডিপ্লয় ছাড়াই নতুন ফিচার চালু/বন্ধ করো, অথবা ধাপে ধাপে রোলআউট করো
        (rollout_percentage দিয়ে — যদিও এই স্কাফোল্ডে percentage-ভিত্তিক ইউজার-সিলেকশন
        লজিক এখনো ফ্রন্টএন্ডে ইমপ্লিমেন্ট করা নেই, শুধু ভ্যালু সেভ হয়)।
      </p>

      <form onSubmit={handleCreate} className="admin-form">
        <label>
          ফ্ল্যাগের নাম (কোডে ব্যবহারের জন্য, snake_case)
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="new_comment_ui"
            required
          />
        </label>
        <label>
          বিবরণ (ঐচ্ছিক)
          <input value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "+ ফ্ল্যাগ তৈরি করো"}
        </button>
      </form>

      {createMutation.isError && <p className="form-error">তৈরি করা যায়নি — এই নামে ফ্ল্যাগ আগে থেকেই আছে।</p>}

      <div className="flags-list">
        {flags?.map((flag) => (
          <div key={flag.id} className="flag-card">
            <div className="flag-info">
              <code className="flag-name">{flag.name}</code>
              {flag.description && <p className="flag-description">{flag.description}</p>}
            </div>

            <div className="flag-controls">
              <label className="toggle-switch">
                <input
                  type="checkbox"
                  checked={flag.is_enabled}
                  onChange={() => handleToggle(flag.id, flag.is_enabled)}
                  disabled={updateMutation.isPending}
                />
                <span className="toggle-slider" />
              </label>
              <span className="toggle-label">{flag.is_enabled ? "চালু" : "বন্ধ"}</span>
            </div>

            <div className="rollout-control">
              <label>রোলআউট: {flag.rollout_percentage}%</label>
              <input
                type="range"
                min={0}
                max={100}
                value={flag.rollout_percentage}
                onChange={(e) => handleRolloutChange(flag.id, Number(e.target.value))}
                disabled={updateMutation.isPending}
              />
            </div>
          </div>
        ))}
      </div>
      {flags?.length === 0 && <p>এখনো কোনো ফিচার ফ্ল্যাগ তৈরি করা হয়নি।</p>}
    </div>
  );
}