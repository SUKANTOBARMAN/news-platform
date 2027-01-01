import type { TrailStep } from "@/api/newsroom";
import "@/components/common/articleTrail.css";

export const ROLE_LABEL: Record<string, string> = { author: "লেখক", editor: "সম্পাদক", publisher: "প্রকাশক-দল", system: "সিস্টেম" };

export function sinceText(iso?: string | null): string {
  if (!iso) return "";
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso + (iso.endsWith("Z") ? "" : "Z")).getTime()) / 60000));
  const bn = (n: number) => n.toLocaleString("bn-BD");
  if (mins < 60) return `${bn(mins)} মিনিট`;
  const h = Math.floor(mins / 60);
  if (h < 48) return `${bn(h)} ঘণ্টা${mins % 60 ? ` ${bn(mins % 60)} মিনিট` : ""}`;
  return `${bn(Math.floor(h / 24))} দিন`;
}

interface HolderInfo {
  status: string;
  holder_name?: string | null;
  holder_role?: string | null;
  holder_since?: string | null;
  overdue?: boolean;
  returned_note?: string | null;
}

/** "এখন: রহিম (সম্পাদক) · ৩ ঘণ্টা" চিপ — বিলম্ব হলে লাল */
export function HolderChip({ a, compact }: { a: HolderInfo; compact?: boolean }) {
  if (!a.holder_role) {
    return <span className="holder-chip is-done">{a.status === "published" ? "✓ প্রকাশিত" : "—"}</span>;
  }
  const who = a.holder_name ? `${a.holder_name} (${ROLE_LABEL[a.holder_role] ?? a.holder_role})` : ROLE_LABEL[a.holder_role] ?? a.holder_role;
  const initial = (a.holder_name ?? ROLE_LABEL[a.holder_role] ?? "?").slice(0, 1);
  return (
    <span className={`holder-chip${a.overdue ? " is-late" : ""}`} title={a.overdue ? "বিলম্বিত — নির্ধারিত সময়ের বেশি অপেক্ষা" : undefined}>
      <span className="holder-av" aria-hidden>{initial}</span>
      <span className="holder-text">{compact ? who : `এখন: ${who}`}{a.holder_since ? ` · ${sinceText(a.holder_since)}` : ""}{a.overdue ? " — বিলম্বিত" : ""}</span>
    </span>
  );
}

/** লেখক ─ সম্পাদক ─ প্রকাশক যাত্রাপথ */
export default function ArticleTrail({ trail }: { trail: TrailStep[] }) {
  if (!trail?.length) return null;
  return (
    <ol className="trail" aria-label="যাত্রাপথ">
      {trail.map((t, i) => (
        <li key={t.key} className={`trail-step is-${t.state}`} aria-current={t.state === "current" ? "step" : undefined}>
          <span className="trail-dot" aria-hidden />
          <span>{t.label}</span>
          {i < trail.length - 1 && <span className="trail-bar" aria-hidden />}
        </li>
      ))}
    </ol>
  );
}
