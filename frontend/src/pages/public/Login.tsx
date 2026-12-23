import { useState } from "react";
import { Link } from "react-router-dom";

import { useLogin } from "@/hooks/useAuth";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const loginMutation = useLogin();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    loginMutation.mutate({ email, password });
  }

  return (
    <div className="auth-form-container">
      <h2>লগইন</h2>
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

        {loginMutation.isError && <p className="form-error">ইমেইল বা পাসওয়ার্ড ভুল।</p>}

        <button type="submit" className="btn-primary" disabled={loginMutation.isPending}>
          {loginMutation.isPending ? "লগইন হচ্ছে..." : "লগইন করো"}
        </button>
      </form>
      <p>
        অ্যাকাউন্ট নেই? <Link to="/register">রেজিস্ট্রেশন করো</Link>
      </p>
    </div>
  );
}