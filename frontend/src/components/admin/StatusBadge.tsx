import "./dataPages.css";

type Tone = "ok" | "warn" | "bad" | "";

const MAP: Record<string, [string, Tone]> = {
  open: ["খোলা", "warn"],
  in_progress: ["চলছে", "warn"],
  waiting_user: ["ব্যবহারকারীর উত্তরের অপেক্ষা", ""],
  resolved: ["সমাধান", "ok"],
  closed: ["বন্ধ", ""],
  pending: ["অপেক্ষমাণ", "warn"],
  completed: ["সম্পন্ন", "ok"],
  ready: ["প্রস্তুত", "ok"],
  processing: ["প্রসেস হচ্ছে", "warn"],
  failed: ["ব্যর্থ", "bad"],
  new: ["নতুন", "warn"],
  reviewing: ["যাচাই চলছে", "warn"],
  investigating: ["তদন্ত চলছে", "warn"],
  low: ["কম", ""],
  normal: ["সাধারণ", ""],
  medium: ["মাঝারি", "warn"],
  high: ["জরুরি", "bad"],
  urgent: ["অতি জরুরি", "bad"],
  active: ["সক্রিয়", "ok"],
  inactive: ["নিষ্ক্রিয়", ""],
  paid: ["পরিশোধিত", "ok"],
  unpaid: ["বাকি", "warn"],
  overdue: ["মেয়াদোত্তীর্ণ", "bad"],
  draft: ["খসড়া", ""],
  sent: ["পাঠানো হয়েছে", "warn"],
  cancelled: ["বাতিল", ""],
};

export function statusLabel(status: string): string {
  return MAP[status]?.[0] ?? status;
}

/** স্ট্যাটাসের কোডকে বাংলা লেবেল ও রঙে দেখায় */
export default function StatusBadge({ status, label, tone }: { status: string; label?: string; tone?: Tone }) {
  const m = MAP[status];
  const t = tone ?? m?.[1] ?? "";
  return <span className={`st-badge ${t ? `is-${t}` : ""}`}>{label ?? m?.[0] ?? status}</span>;
}
