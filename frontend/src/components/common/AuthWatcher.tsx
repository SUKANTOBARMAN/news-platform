import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

import { AUTH_EXPIRED_EVENT } from "@/lib/authStorage";

/** টোকেন রিফ্রেশ ব্যর্থ হলে রিলোড ছাড়াই লগইন পেজে নেয় (পেজের অন্য স্টেট/ড্রাফট নষ্ট হয় না) */
export default function AuthWatcher() {
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();

  useEffect(() => {
    const onExpired = () => {
      qc.setQueryData(["currentUser"], null);
      if (location.pathname !== "/login") navigate("/login?expired=1", { replace: false });
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, [navigate, location.pathname, qc]);

  return null;
}
