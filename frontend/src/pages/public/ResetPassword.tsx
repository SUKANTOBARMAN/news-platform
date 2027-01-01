import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { resetPassword } from "@/api/auth";
import AuthShell from "@/components/common/AuthShell";
import "./authFlow.css";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (pw.length < 10) return setError("পাসওয়ার্ড কমপক্ষে ১০ অক্ষরের হতে হবে।");
    if (pw !== pw2) return setError("দুই জায়গার পাসওয়ার্ড মিলছে না।");
    setBusy(true);
    try {
      await resetPassword(token, pw);
      setDone(true);
    } catch (err) {
      const d = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      setError(typeof d === "string" ? d : "লিংকটি অবৈধ বা মেয়াদোত্তীর্ণ — নতুন লিংক চান।");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="নতুন পাসওয়ার্ড" subtitle="কমপক্ষে ১০ অক্ষরের একটি পাসওয়ার্ড দিন" footer={<Link to="/login">← লগইনে ফিরুন</Link>}>
      {!token ? (
        <p className="auth-note is-warn">
          লিংকটি সম্পূর্ণ নয়। <Link to="/forgot-password">নতুন লিংক চান</Link>
        </p>
      ) : done ? (
        <p className="auth-note is-ok">
          পাসওয়ার্ড বদলানো হয়েছে। নিরাপত্তার জন্য সব ডিভাইস থেকে লগআউট করা হয়েছে। <Link to="/login">এখন লগইন করুন</Link>
        </p>
      ) : (
        <form onSubmit={submit} className="auth-form">
          <label>
            নতুন পাসওয়ার্ড
            <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={10} autoComplete="new-password" />
          </label>
          <label>
            আবার লিখুন
            <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} required autoComplete="new-password" />
          </label>
          {error && (
            <p className="form-error">
              {error} <Link to="/forgot-password">নতুন লিংক চান</Link>
            </p>
          )}
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "সংরক্ষণ হচ্ছে..." : "পাসওয়ার্ড বদলান"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
