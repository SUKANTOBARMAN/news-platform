export type AutosaveStatus = "idle" | "pending" | "saving" | "saved" | "error" | "conflict" | "blocked";

interface AutosaveIndicatorProps {
  status: AutosaveStatus;
}

export default function AutosaveIndicator({ status }: AutosaveIndicatorProps) {
  const labels: Record<AutosaveStatus, string> = {
    idle: "",
    pending: "পরিবর্তন সংরক্ষণের অপেক্ষায়…",
    saving: "সেভ হচ্ছে…",
    saved: "✓ সেভ হয়েছে",
    error: "✗ সেভ করা যায়নি",
    conflict: "⚠ সংস্করণ-সংঘর্ষ",
    blocked: "⚠ সেভ বন্ধ",
  };

  if (status === "idle") return null;

  return <span className={`autosave-indicator autosave-${status}`} role="status">{labels[status]}</span>;
}
