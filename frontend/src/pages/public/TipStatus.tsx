import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import "@/pages/public/misc.css"
import { useCheckTipStatus } from "@/hooks/useTips";

const STEPS = ["new", "reviewing", "investigating", "closed"];

const STATUS_LABELS: Record<string, string> = {
  new: "নতুন — এখনো রিভিউ হয়নি",
  reviewing: "রিভিউ হচ্ছে",
  investigating: "তদন্ত চলছে",
  closed: "বন্ধ করা হয়েছে",
};

export default function TipStatusPage() {
  const [searchParams] = useSearchParams();
  const [code, setCode] = useState(searchParams.get("code") ?? "");
  const [submittedCode, setSubmittedCode] = useState(searchParams.get("code") ?? "");

  const { data: status, isError, isLoading } = useCheckTipStatus(submittedCode);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmittedCode(code);
  }

  return (
    <div className="auth-form-container">
      <h2>টিপের অবস্থা দেখুন</h2>
      <form onSubmit={handleSubmit} className="auth-form">
        <label>
          আপনার ট্র্যাকিং কোড
          <input value={code} onChange={(e) => setCode(e.target.value)} required />
        </label>
        <button type="submit" className="btn-primary">
          দেখুন
        </button>
      </form>

      {isLoading && <p>লোড হচ্ছে...</p>}
      {isError && submittedCode && <p className="form-error">এই কোড দিয়ে কোনো টিপ পাওয়া যায়নি।</p>}
      {status && (
        <div className="tip-steps">
          <p className="tip-current">{STATUS_LABELS[status.status] ?? status.status}</p>
          <ol>
            {STEPS.map((st, i) => (
              <li key={st} className={i <= STEPS.indexOf(status.status) ? "is-done" : ""}>
                <span>{i <= STEPS.indexOf(status.status) ? "✓" : ""}</span>
                {{ new: "জমা হয়েছে", reviewing: "যাচাই চলছে", investigating: "তদন্ত চলছে", closed: "সম্পন্ন" }[st]}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}