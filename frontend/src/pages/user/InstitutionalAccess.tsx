import { useState } from "react";

import { useCheckInstitutionalAccess } from "@/hooks/useBilling";

export default function InstitutionalAccessPage() {
  const [email, setEmail] = useState("");
  const checkMutation = useCheckInstitutionalAccess();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    checkMutation.mutate(email);
  }

  return (
    <div className="auth-form-container">
      <h2>ইনস্টিটিউশনাল অ্যাক্সেস</h2>
      <p>তোমার প্রতিষ্ঠানের (বিশ্ববিদ্যালয়/অফিস) ইমেইল দিয়ে চেক করো ফ্রি আনলিমিটেড অ্যাক্সেস পাও কিনা।</p>

      <form onSubmit={handleSubmit} className="auth-form">
        <label>
          তোমার প্রাতিষ্ঠানিক ইমেইল
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <button type="submit" className="btn-primary" disabled={checkMutation.isPending}>
          {checkMutation.isPending ? "চেক হচ্ছে..." : "চেক করো"}
        </button>
      </form>

      {checkMutation.isSuccess && (
        <div className={checkMutation.data.has_access ? "info-banner" : "form-error"}>
          {checkMutation.data.has_access
            ? `🎉 তোমার ইমেইল ${checkMutation.data.organization_name}-এর সাথে যুক্ত — আনলিমিটেড অ্যাক্সেস দেওয়া হয়েছে!`
            : "এই ডোমেইনের সাথে কোনো প্রতিষ্ঠান নিবন্ধিত নেই।"}
        </div>
      )}
    </div>
  );
}