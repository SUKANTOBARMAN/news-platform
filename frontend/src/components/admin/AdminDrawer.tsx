import { useEffect, type ReactNode } from "react";
import "./dataPages.css";

interface AdminDrawerProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** ডান পাশের ড্রয়ার (ডেস্কটপ) / প্রায় পূর্ণ-স্ক্রিন শিট (মোবাইল) — তৈরি ও সম্পাদনার ফর্মের জন্য */
export default function AdminDrawer({ open, title, onClose, children }: AdminDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="drawer-root">
      <div className="drawer-dim" onClick={onClose} />
      <aside className="drawer-panel" role="dialog" aria-modal="true" aria-label={title}>
        <header className="drawer-head">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" aria-label="বন্ধ করুন" onClick={onClose}>
            ✕
          </button>
        </header>
        <div className="drawer-body">{children}</div>
      </aside>
    </div>
  );
}
