import { useEffect, useRef, useState } from "react";

interface CoverPickerProps {
  file: File | null;
  onChange: (file: File | null) => void;
  currentUrl?: string | null;
  label?: string;
}

const OK = ["image/jpeg", "image/png", "image/webp"];
const MAX_MB = 5;

/** কভার ছবি বাছাই — প্রিভিউসহ (JPG/PNG/WebP, সর্বোচ্চ ৫ MB) */
export default function CoverPicker({ file, onChange, currentUrl, label = "কভার ছবি" }: CoverPickerProps) {
  const ref = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function pick(f: File | undefined) {
    setError(null);
    if (!f) return;
    if (!OK.includes(f.type)) return setError("শুধু JPG, PNG বা WebP চলবে");
    if (f.size > MAX_MB * 1024 * 1024) return setError(`ছবি ${MAX_MB.toLocaleString("bn-BD")} MB-এর বেশি`);
    onChange(f);
  }

  const shown = preview ?? currentUrl ?? null;

  return (
    <div className="cover-field">
      <b style={{ display: "block", textAlign: "left", marginBottom: 6 }}>{label}</b>
      {shown && <img src={shown} alt="কভার ছবির প্রিভিউ" />}
      <button type="button" className="btn-secondary" onClick={() => ref.current?.click()}>
        {shown ? "ছবি বদলান" : "ছবি বাছুন"}
      </button>
      {file && (
        <button type="button" className="link-button" style={{ marginLeft: 8 }} onClick={() => onChange(null)}>
          সরান
        </button>
      )}
      <input ref={ref} type="file" accept={OK.join(",")} hidden onChange={(e) => pick(e.target.files?.[0])} />
      <small>সর্বোচ্চ {MAX_MB.toLocaleString("bn-BD")} MB · ১৬:৯ অনুপাতে সবচেয়ে ভালো দেখায়</small>
      {error && <small style={{ color: "#a4161a" }}>{error}</small>}
    </div>
  );
}
