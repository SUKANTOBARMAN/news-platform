import { useState } from "react";
import { Link } from "react-router-dom";

import { changeMyPassword } from "@/api/users";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { useCurrentUser, useLogoutAll, useResendVerification, useRevokeSession, useSessions } from "@/hooks/useAuth";
import { formatDateTime } from "@/lib/utils";
import "@/pages/public/authFlow.css";

export default function SecurityPage() {
  const { data: user, isLoading, isError } = useCurrentUser();
  const sessions = useSessions();
  const revoke = useRevokeSession();
  const logoutAll = useLogoutAll();
  const resend = useResendVerification();
  const confirm = useConfirm();
  const toast = useToast();

  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (isLoading) return <Loading />;
  if (isError || !user) return <ErrorMessage message="এই পেজ দেখতে লগইন করতে হবে।" />;

  async function change(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (pw.length < 10) return setError("নতুন পাসওয়ার্ড কমপক্ষে ১০ অক্ষরের হতে হবে।");
    if (pw !== pw2) return setError("দুই জায়গার নতুন পাসওয়ার্ড মিলছে না।");
    setBusy(true);
    try {
      await changeMyPassword(cur, pw);
      setCur("");
      setPw("");
      setPw2("");
      toast.success("পাসওয়ার্ড বদলানো হয়েছে। অন্য সব ডিভাইস লগআউট হয়েছে।");
      sessions.refetch();
    } catch (err) {
      const d = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      setError(typeof d === "string" ? d : "পাসওয়ার্ড বদলানো যায়নি।");
    } finally {
      setBusy(false);
    }
  }

  async function onLogoutAll() {
    const ok = await confirm({
      title: "সব ডিভাইস থেকে লগআউট",
      message: "এই ডিভাইসসহ সব জায়গা থেকে আপনি লগআউট হবেন। আবার লগইন করতে হবে।",
      confirmLabel: "লগআউট করুন",
    });
    if (ok) logoutAll.mutate();
  }

  async function onRevoke(familyId: string, label: string | null) {
    const ok = await confirm({
      title: "এই ডিভাইস লগআউট করবেন?",
      message: `${label ?? "অজানা ডিভাইস"} থেকে আপনি লগআউট হয়ে যাবেন।`,
      confirmLabel: "লগআউট",
    });
    if (!ok) return;
    revoke.mutate(familyId, { onSuccess: () => toast.success("ডিভাইসটি লগআউট হয়েছে"), onError: () => toast.error("কাজটি সম্পন্ন হয়নি") });
  }

  return (
    <div className="sec-page">
      <h2>নিরাপত্তা ও সেশন</h2>

      <section className="sec-card">
        <h3>ইমেইল</h3>
        {!user.email ? (
          <p className="sub">অ্যাকাউন্টে ইমেইল নেই।</p>
        ) : user.email_verified_at ? (
          <p className="sub">{user.email} — যাচাই করা হয়েছে ✓ ({formatDateTime(user.email_verified_at)})</p>
        ) : (
          <>
            <p className="sub">{user.email} — এখনো যাচাই হয়নি।</p>
            <button type="button" className="btn-line" disabled={resend.isPending || resend.isSuccess} onClick={() => resend.mutate()}>
              {resend.isSuccess ? "লিংক পাঠানো হয়েছে" : "যাচাই লিংক পাঠান"}
            </button>
          </>
        )}
      </section>

      <section className="sec-card">
        <h3>পাসওয়ার্ড বদলান</h3>
        <p className="sub">বদলালে এই ডিভাইস বাদে বাকি সব ডিভাইস লগআউট হবে।</p>
        <form className="sec-form" onSubmit={change}>
          <label>
            বর্তমান পাসওয়ার্ড
            <input type="password" value={cur} onChange={(e) => setCur(e.target.value)} required autoComplete="current-password" />
          </label>
          <label>
            নতুন পাসওয়ার্ড
            <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={10} autoComplete="new-password" />
            <span className="auth-hint">কমপক্ষে ১০ অক্ষর</span>
          </label>
          <label>
            নতুন পাসওয়ার্ড আবার
            <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} required autoComplete="new-password" />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "সংরক্ষণ হচ্ছে..." : "পাসওয়ার্ড বদলান"}
          </button>
          <Link to="/forgot-password" className="auth-hint">বর্তমান পাসওয়ার্ড মনে নেই?</Link>
        </form>
      </section>

      <section className="sec-card">
        <h3>লগইন করা ডিভাইস</h3>
        <p className="sub">অচেনা কিছু দেখলে সেটি লগআউট করুন এবং পাসওয়ার্ড বদলান।</p>
        {sessions.isLoading ? (
          <Loading />
        ) : sessions.isError ? (
          <ErrorMessage onRetry={() => sessions.refetch()} />
        ) : (
          <ul className="sess-list">
            {(sessions.data ?? []).map((s) => (
              <li key={s.family_id} className="sess-item">
                <div>
                  <b>
                    {s.device_label ?? "অজানা ডিভাইস"}
                    {s.is_current && <span className="sess-cur">এই ডিভাইস</span>}
                  </b>
                  <small>
                    {s.ip_address ? `${s.ip_address} · ` : ""}শেষ ব্যবহার: {formatDateTime(s.last_used_at ?? s.created_at)}
                  </small>
                </div>
                {!s.is_current && (
                  <button type="button" className="btn-line" disabled={revoke.isPending} onClick={() => onRevoke(s.family_id, s.device_label)}>
                    লগআউট
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        <div style={{ marginTop: 14 }}>
          <button type="button" className="btn-line is-danger" onClick={onLogoutAll} disabled={logoutAll.isPending}>
            সব ডিভাইস থেকে লগআউট
          </button>
        </div>
      </section>
    </div>
  );
}
