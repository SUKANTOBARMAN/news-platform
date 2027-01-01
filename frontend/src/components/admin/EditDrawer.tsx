import { useEffect, useState } from "react";

import AdminDrawer from "@/components/admin/AdminDrawer";
import { useToast } from "@/components/common/UiFeedback";

export type FieldType = "text" | "number" | "textarea" | "select" | "checkbox" | "list" | "json" | "datetime";

export interface EditField {
  key: string;
  label: string;
  type?: FieldType;
  options?: { value: string; label: string }[];
  hint?: string;
  required?: boolean;
}

type Values = Record<string, unknown>;

interface EditDrawerProps {
  open: boolean;
  title: string;
  fields: EditField[];
  initial: Values | null;
  /** শুধু বদলানো ফিল্ড নয়, সব ফিল্ডের মান পাঠায়; ব্যর্থ হলে throw করুন */
  onSave: (values: Values) => Promise<unknown>;
  onClose: () => void;
  saveLabel?: string;
}

function toInput(v: unknown, type: FieldType): string {
  if (v === null || v === undefined) return "";
  if (type === "list") return Array.isArray(v) ? v.join(", ") : String(v);
  if (type === "json") return JSON.stringify(v, null, 2);
  if (type === "datetime") return String(v).slice(0, 16);
  return String(v);
}

function fromInput(s: string, type: FieldType): unknown {
  if (type === "number") return s.trim() === "" ? null : Number(s);
  if (type === "list") return s.split(",").map((x) => x.trim()).filter(Boolean);
  if (type === "json") return s.trim() === "" ? null : JSON.parse(s);
  if (type === "datetime") return s ? s : null;
  return s;
}

/** যেকোনো রিসোর্সের "সম্পাদনা" ড্রয়ার — ফিল্ড-তালিকা দিলেই ফর্ম বানায়, সার্ভারের কারণ-বার্তা দেখায় */
export default function EditDrawer({ open, title, fields, initial, onSave, onClose, saveLabel = "সংরক্ষণ" }: EditDrawerProps) {
  const toast = useToast();
  const [raw, setRaw] = useState<Record<string, string | boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !initial) return;
    const next: Record<string, string | boolean> = {};
    for (const f of fields) {
      const t = f.type ?? "text";
      next[f.key] = t === "checkbox" ? Boolean(initial[f.key]) : toInput(initial[f.key], t);
    }
    setRaw(next);
    setError("");
  }, [open, initial, fields]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const out: Values = {};
    try {
      for (const f of fields) {
        const t = f.type ?? "text";
        out[f.key] = t === "checkbox" ? Boolean(raw[f.key]) : fromInput(String(raw[f.key] ?? ""), t);
      }
    } catch {
      return setError("কোনো ফিল্ডে ভুল ফরম্যাট আছে (JSON ঠিক আছে কি দেখুন)।");
    }
    setBusy(true);
    try {
      await onSave(out);
      toast.success("সংরক্ষিত হয়েছে");
      onClose();
    } catch (err) {
      const d = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      setError(typeof d === "string" ? d : "সংরক্ষণ করা যায়নি।");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminDrawer open={open} title={title} onClose={onClose}>
      <form className="drawer-body sec-form" style={{ maxWidth: "none" }} onSubmit={submit}>
        {fields.map((f) => {
          const t = f.type ?? "text";
          const v = raw[f.key];
          return (
            <label key={f.key} style={t === "checkbox" ? { display: "flex", gap: 8, alignItems: "center" } : undefined}>
              {t === "checkbox" ? (
                <>
                  <input type="checkbox" checked={Boolean(v)} onChange={(e) => setRaw({ ...raw, [f.key]: e.target.checked })} />
                  {f.label}
                </>
              ) : (
                <>
                  {f.label}
                  {t === "textarea" || t === "json" ? (
                    <textarea rows={t === "json" ? 6 : 4} value={String(v ?? "")} required={f.required} onChange={(e) => setRaw({ ...raw, [f.key]: e.target.value })} style={{ padding: 8, border: "1px solid #bdb8a8", font: "inherit" }} />
                  ) : t === "select" ? (
                    <select value={String(v ?? "")} onChange={(e) => setRaw({ ...raw, [f.key]: e.target.value })} style={{ padding: 8, border: "1px solid #bdb8a8", font: "inherit" }}>
                      {f.options?.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={t === "number" ? "number" : t === "datetime" ? "datetime-local" : "text"}
                      step={t === "number" ? "any" : undefined}
                      value={String(v ?? "")}
                      required={f.required}
                      onChange={(e) => setRaw({ ...raw, [f.key]: e.target.value })}
                    />
                  )}
                  {f.hint && <span className="auth-hint">{f.hint}</span>}
                </>
              )}
            </label>
          );
        })}
        {error && <p className="form-error">{error}</p>}
        <div className="drawer-actions">
          <button type="button" className="btn-line" onClick={onClose}>বাতিল</button>
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? "সংরক্ষণ হচ্ছে..." : saveLabel}</button>
        </div>
      </form>
    </AdminDrawer>
  );
}
