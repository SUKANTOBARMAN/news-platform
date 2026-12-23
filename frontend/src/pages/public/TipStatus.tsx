import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import "@/pages/public/misc.css"
import { useCheckTipStatus } from "@/hooks/useTips";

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
      <h2>টিপের স্ট্যাটাস চেক করো</h2>
      <form onSubmit={handleSubmit} className="auth-form">
        <label>
          তোমার ট্র্যাকিং কোড
          <input value={code} onChange={(e) => setCode(e.target.value)} required />
        </label>
        <button type="submit" className="btn-primary">
          চেক করো
        </button>
      </form>

      {isLoading && <p>লোড হচ্ছে...</p>}
      {isError && submittedCode && <p className="form-error">এই কোড দিয়ে কোনো টিপ পাওয়া যায়নি।</p>}
      {status && (
        <div className="info-banner">
          <p>স্ট্যাটাস: {STATUS_LABELS[status.status] ?? status.status}</p>
        </div>
      )}
    </div>
  );
}