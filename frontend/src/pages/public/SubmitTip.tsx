import { useState } from "react";
import "@/pages/public/misc.css"
import { useSubmitTip } from "@/hooks/useTips";

const CATEGORIES = [
  { value: "general", label: "সাধারণ" },
  { value: "corruption", label: "দুর্নীতি" },
  { value: "safety", label: "নিরাপত্তা" },
  { value: "editorial_concern", label: "সম্পাদকীয় উদ্বেগ" },
];

export default function SubmitTipPage() {
  const submitMutation = useSubmitTip();
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState("general");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitMutation.mutate({ message, category });
  }

  if (submitMutation.isSuccess) {
    return (
      <div className="tip-confirmation">
        <h2>✓ তোমার টিপ পাঠানো হয়েছে</h2>
        <p>এই কোডটা সংরক্ষণ করো — এটা দিয়েই পরে তোমার টিপের স্ট্যাটাস চেক করতে পারবে। এটা কোথাও লেখা থাকবে না, শুধু একবারই দেখানো হচ্ছে।</p>
        <div className="tracking-code-box">{submitMutation.data.anonymous_tracking_code}</div>
        <p className="tip-hint">
          <a href={`/tip-status?code=${submitMutation.data.anonymous_tracking_code}`}>
            এখনই স্ট্যাটাস চেক করো
          </a>
        </p>
      </div>
    );
  }

  return (
    <div className="auth-form-container">
      <h2>গোপনীয় টিপ পাঠাও</h2>
      <p className="tip-privacy-note">
        🔒 এটা সম্পূর্ণ অ্যানোনিমাস — তোমার লগইন, IP, বা কোনো পরিচয়-প্রকাশক তথ্য সংরক্ষণ করা হয় না।
      </p>

      <form onSubmit={handleSubmit} className="auth-form">
        <label>
          বিষয়
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          বিস্তারিত
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={6}
            required
            placeholder="যা জানাতে চাও বিস্তারিত লেখো..."
          />
        </label>
        <button type="submit" className="btn-primary" disabled={submitMutation.isPending}>
          {submitMutation.isPending ? "পাঠানো হচ্ছে..." : "গোপনীয়ভাবে পাঠাও"}
        </button>
      </form>
    </div>
  );
}