import { Link } from "react-router-dom";
import { Lock } from "lucide-react";

interface PaywallGateProps {
  reason?: string | null;
}

export default function PaywallGate({ reason }: PaywallGateProps) {
  const needLogin = reason === "login_required";
  return (
    <div className="pw-gate">
      <div className="pw-gate__fade" />
      <div className="pw-gate__box">
        <Lock size={22} />
        <h3>{needLogin ? "পুরো খবরটি পড়তে লগইন করুন" : "পুরো খবরটি পড়তে সাবস্ক্রাইব করুন"}</h3>
        <p>এই মাসের বিনামূল্যে পড়ার সীমা শেষ হয়েছে অথবা এটি প্রিমিয়াম কনটেন্ট।</p>
        <div className="pw-gate__actions">
          {needLogin && (
            <Link className="btn-secondary" to="/login">
              লগইন
            </Link>
          )}
          <Link className="btn-primary" to="/subscribe">
            প্ল্যান দেখুন
          </Link>
        </div>
      </div>
    </div>
  );
}
