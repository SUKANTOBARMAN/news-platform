type AutosaveStatus = "idle" | "saving" | "saved" | "error";

interface AutosaveIndicatorProps {
  status: AutosaveStatus;
}

export default function AutosaveIndicator({ status }: AutosaveIndicatorProps) {
  const labels: Record<AutosaveStatus, string> = {
    idle: "",
    saving: "সেভ হচ্ছে...",
    saved: "✓ সেভ হয়েছে",
    error: "✗ সেভ করা যায়নি",
  };

  if (status === "idle") return null;

  return <span className={`autosave-indicator autosave-${status}`}>{labels[status]}</span>;
}