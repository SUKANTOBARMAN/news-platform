import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

import { verifyEmail } from "@/api/auth";
import AuthShell from "@/components/common/AuthShell";
import "./authFlow.css";

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const qc = useQueryClient();
  const [state, setState] = useState<"loading" | "ok" | "fail">(token ? "loading" : "fail");
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true; // StrictMode-এ দু'বার চলা ঠেকাতে (লিংক একবারই কাজ করে)
    verifyEmail(token)
      .then(() => {
        setState("ok");
        qc.invalidateQueries({ queryKey: ["currentUser"] });
      })
      .catch(() => setState("fail"));
  }, [token, qc]);

  return (
    <AuthShell title="ইমেইল যাচাই" subtitle="আপনার ইমেইল নিশ্চিত করা হচ্ছে" footer={<Link to="/">← হোমে ফিরুন</Link>}>
      {state === "loading" && <p className="auth-note">যাচাই হচ্ছে…</p>}
      {state === "ok" && <p className="auth-note is-ok">ইমেইল যাচাই সম্পন্ন হয়েছে। ধন্যবাদ!</p>}
      {state === "fail" && (
        <p className="auth-note is-warn">
          লিংকটি অবৈধ বা মেয়াদোত্তীর্ণ। লগইন করে <Link to="/security">নিরাপত্তা ও সেশন</Link> পেজ থেকে নতুন লিংক চান।
        </p>
      )}
    </AuthShell>
  );
}
