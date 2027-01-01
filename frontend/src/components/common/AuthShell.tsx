import type { ReactNode } from "react";

/** লগইন/রেজিস্টারের জন্য দুই-কলামের লেআউট (বামে প্রতিশ্রুতি, ডানে ফর্ম; মোবাইলে শুধু ফর্ম) */
export default function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="auth-split">
      <aside className="auth-pitch">
        <h2>সত্য খবর, সবার আগে।</h2>
        <p>অ্যাকাউন্ট খুলে সংরক্ষণ, ফলো ও মন্তব্যের সুবিধা নিন।</p>
        <ul>
          <li>পছন্দের লেখা সংরক্ষণ</li>
          <li>বিষয় ও লেখক ফলো</li>
          <li>সব ডিভাইসে একই পাঠ</li>
        </ul>
      </aside>
      <div className="auth-form-container">
        <h2>{title}</h2>
        <p className="auth-sub">{subtitle}</p>
        {children}
        <p className="auth-foot">{footer}</p>
      </div>
    </div>
  );
}
