import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import AuthShell from "@/components/common/AuthShell";
import { useLogin } from "@/hooks/useAuth";
import "./authFlow.css";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const loginMutation = useLogin();
  const [params] = useSearchParams();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    loginMutation.mutate({ email, password });
  }

  return (
    <AuthShell title="লগইন" subtitle="আপনার অ্যাকাউন্টে প্রবেশ করুন" footer={<>অ্যাকাউন্ট নেই? <Link to="/register">রেজিস্ট্রেশন করুন</Link></>}>
      {params.get("expired") && <p className="auth-note is-warn">সেশনের মেয়াদ শেষ হয়েছে — আবার লগইন করুন।</p>}
      {params.get("registered") && <p className="auth-note is-ok">অ্যাকাউন্ট তৈরি হয়েছে। ইমেইলে যাচাই লিংক পাঠানো হয়েছে — এখন লগইন করুন।</p>}
      <form onSubmit={handleSubmit} className="auth-form">
        <label>
          ইমেইল
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          পাসওয়ার্ড
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>

        <div className="auth-link-row">
          <Link to="/forgot-password">পাসওয়ার্ড ভুলে গেছেন?</Link>
        </div>

        {loginMutation.isError && <p className="form-error">ইমেইল বা পাসওয়ার্ড ভুল।</p>}

        <button type="submit" className="btn-primary" disabled={loginMutation.isPending}>
          {loginMutation.isPending ? "লগইন হচ্ছে..." : "লগইন করুন"}
        </button>
      </form>
    </AuthShell>
  );
}