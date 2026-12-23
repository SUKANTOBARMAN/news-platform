import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useCreateFactCheck } from "@/hooks/useIntegrity";
import { RATING_LABELS } from "@/types";

export default function CreateFactCheckPage() {
  const createMutation = useCreateFactCheck();
  const navigate = useNavigate();

  const [claim, setClaim] = useState("");
  const [claimant, setClaimant] = useState("");
  const [rating, setRating] = useState("half_true");
  const [reviewBody, setReviewBody] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { claim, rating, reviewBody, claimant: claimant || undefined },
      { onSuccess: () => navigate("/editorial/factchecks") },
    );
  }

  return (
    <div className="admin-form-page">
      <h2>নতুন ফ্যাক্ট-চেক</h2>
      <form onSubmit={handleSubmit} className="admin-form">
        <label>
          দাবি (Claim)
          <textarea value={claim} onChange={(e) => setClaim(e.target.value)} rows={2} required />
        </label>
        <label>
          দাবিদার (ঐচ্ছিক)
          <input value={claimant} onChange={(e) => setClaimant(e.target.value)} placeholder="যেমন: কোনো রাজনীতিবিদ" />
        </label>
        <label>
          রেটিং
          <select value={rating} onChange={(e) => setRating(e.target.value)}>
            {Object.entries(RATING_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          বিশ্লেষণ
          <textarea
            value={reviewBody}
            onChange={(e) => setReviewBody(e.target.value)}
            rows={5}
            required
            placeholder="কেন এই রেটিং দেওয়া হলো তার বিস্তারিত ব্যাখ্যা"
          />
        </label>

        {createMutation.isError && <p className="form-error">প্রকাশ করা যায়নি।</p>}

        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "প্রকাশ হচ্ছে..." : "প্রকাশ করো"}
        </button>
      </form>
    </div>
  );
}