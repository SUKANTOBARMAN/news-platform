import { useState } from "react";
import { Link } from "react-router-dom";

import { forgotPassword } from "@/api/auth";
import AuthShell from "@/components/common/AuthShell";
import "./authFlow.css";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      setError(status === 429 ? "অনেকবার চেষ্টা হয়েছে — কিছুক্ষণ পরে আবার চেষ্টা করুন।" : "এই মুহূর্তে অনুরোধ পাঠানো যায়নি।");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="পাসওয়ার্ড ভুলে গেছেন?" subtitle="ইমেইল দিন — রিসেট লিংক পাঠানো হবে" footer={<Link to="/login">← লগইনে ফিরুন</Link>}>
      {sent ? (
        <p className="auth-note is-ok">
          ওই ইমেইলে অ্যাকাউন্ট থাকলে একটি রিসেট লিংক পাঠানো হয়েছে। লিংকটি ৩০ মিনিট কাজ করবে। ইনবক্স ও স্প্যাম ফোল্ডার দেখুন।
        </p>
      ) : (
        <form onSubmit={submit} className="auth-form">
          <label>
            ইমেইল
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "পাঠানো হচ্ছে..." : "রিসেট লিংক পাঠান"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
