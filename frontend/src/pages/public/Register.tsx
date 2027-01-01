import { useState } from "react";
import { Link } from "react-router-dom";

import AuthShell from "@/components/common/AuthShell";
import { useRegister } from "@/hooks/useAuth";

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    email: "",
    password: "",
  });
  const registerMutation = useRegister();

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    registerMutation.mutate(formData);
  }

  return (
    <AuthShell title="নতুন অ্যাকাউন্ট" subtitle="কয়েক সেকেন্ডেই খুলে ফেলুন" footer={<>অ্যাকাউন্ট আছে? <Link to="/login">লগইন করুন</Link></>}>
      <form onSubmit={handleSubmit} className="auth-form">
        <label>
          প্রথম নাম
          <input name="first_name" value={formData.first_name} onChange={handleChange} required />
        </label>
        <label>
          শেষ নাম
          <input name="last_name" value={formData.last_name} onChange={handleChange} required />
        </label>
        <label>
          ইমেইল
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            required
          />
        </label>
        <label>
          পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)
          <input
            type="password"
            name="password"
            value={formData.password}
            onChange={handleChange}
            minLength={8}
            required
          />
        </label>

        {registerMutation.isError && (
          <p className="form-error">রেজিস্ট্রেশন ব্যর্থ — ইমেইলটা হয়তো আগে থেকেই ব্যবহৃত।</p>
        )}

        <button type="submit" className="btn-primary" disabled={registerMutation.isPending}>
          {registerMutation.isPending ? "রেজিস্ট্রেশন হচ্ছে..." : "অ্যাকাউন্ট খুলুন"}
        </button>
      </form>
    </AuthShell>
  );
}