import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import "@/components/admin/dataPages.css";
import { useToast } from "@/components/common/UiFeedback";
import { useCreateFactCheck } from "@/hooks/useIntegrity";
import { RATING_LABELS } from "@/types";

const TONE: Record<string, string> = { true: "is-ok", mostly_true: "is-ok", half_true: "is-warn", unverifiable: "", mostly_false: "is-bad", false: "is-bad", misleading: "is-bad" };

export default function CreateFactCheckPage() {
  const createMutation = useCreateFactCheck();
  const navigate = useNavigate();
  const toast = useToast();

  const [claim, setClaim] = useState("");
  const [claimant, setClaimant] = useState("");
  const [rating, setRating] = useState("half_true");
  const [reviewBody, setReviewBody] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { claim, rating, reviewBody, claimant: claimant || undefined },
      {
        onSuccess: () => {
          toast.success("ফ্যাক্ট-চেক প্রকাশিত হয়েছে");
          navigate("/editorial/factchecks");
        },
      },
    );
  }

  return (
    <div className="admin-form-page">
      <div className="data-head">
        <div>
          <h2>নতুন ফ্যাক্ট-চেক</h2>
          <p>
            <Link to="/editorial/factchecks">← সব ফ্যাক্ট-চেক</Link>
          </p>
        </div>
      </div>
      <form onSubmit={handleSubmit} className="admin-form form-card">
        <label>
          যাচাই করা দাবি
          <textarea value={claim} onChange={(e) => setClaim(e.target.value)} rows={2} required placeholder="কোন দাবিটি যাচাই করছেন?" />
        </label>
        <label>
          দাবিদার (ঐচ্ছিক)
          <input value={claimant} onChange={(e) => setClaimant(e.target.value)} placeholder="যেমন: কোনো রাজনীতিবিদ / পোস্ট" />
        </label>
        <div className="field-label">রেটিং</div>
        <div className="rating-seg" role="radiogroup" aria-label="রেটিং">
          {Object.entries(RATING_LABELS).map(([value, label]) => (
            <button key={value} type="button" role="radio" aria-checked={rating === value} className={`rating-opt ${TONE[value] ?? ""} ${rating === value ? "is-on" : ""}`} onClick={() => setRating(value)}>
              {label}
            </button>
          ))}
        </div>
        <label>
          বিশ্লেষণ ও প্রমাণ
          <textarea value={reviewBody} onChange={(e) => setReviewBody(e.target.value)} rows={6} required placeholder="কেন এই রেটিং — তথ্যসূত্রসহ ব্যাখ্যা করুন" />
        </label>

        {createMutation.isError && <p className="form-error">প্রকাশ করা যায়নি।</p>}

        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "প্রকাশ হচ্ছে..." : "প্রকাশ করুন"}
        </button>
      </form>
    </div>
  );
}
