/**
 * টোস্ট বার্তা ও কনফার্ম ডায়ালগ — পুরো অ্যাপে একটাই Provider (main.tsx-এ বসানো)।
 *
 *   const toast = useToast();      toast.success("সংরক্ষিত হয়েছে");  toast.error("সংরক্ষণ করা যায়নি");
 *   const confirm = useConfirm();  if (await confirm({ title: "...", message: "..." })) { ... }
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import "./states.css";

type ToastKind = "success" | "error";
interface ToastItem { id: number; kind: ToastKind; text: string }
interface ToastApi { success: (text: string) => void; error: (text: string) => void }

interface ConfirmOptions { title?: string; message?: string; confirmLabel?: string; cancelLabel?: string }
type ConfirmFn = (opts?: ConfirmOptions) => Promise<boolean>;

const ToastContext = createContext<ToastApi | null>(null);
const ConfirmContext = createContext<ConfirmFn | null>(null);

export function UiFeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const [dialog, setDialog] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);

  const push = useCallback((kind: ToastKind, text: string) => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-2), { id, kind, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 6000 : 3500);
  }, []);

  const toastApi = useMemo<ToastApi>(
    () => ({ success: (t) => push("success", t), error: (t) => push("error", t) }),
    [push],
  );

  const confirm = useCallback<ConfirmFn>(
    (opts = {}) => new Promise<boolean>((resolve) => setDialog({ ...opts, resolve })),
    [],
  );

  function close(result: boolean) {
    dialog?.resolve(result);
    setDialog(null);
  }

  // Esc = বাতিল
  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        dialog.resolve(false);
        setDialog(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog]);

  return (
    <ToastContext.Provider value={toastApi}>
      <ConfirmContext.Provider value={confirm}>
        {children}

        <div className="toast-stack" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.kind === "error" ? "is-error" : ""}`} role={t.kind === "error" ? "alert" : "status"}>
              <span aria-hidden="true">{t.kind === "error" ? "!" : "✓"}</span>
              <span className="toast-text">{t.text}</span>
              <button type="button" className="toast-close" aria-label="বন্ধ করুন" onClick={() => setToasts((l) => l.filter((x) => x.id !== t.id))}>
                ×
              </button>
            </div>
          ))}
        </div>

        {dialog && (
          <div className="dialog-backdrop" onClick={() => close(false)}>
            <div className="dialog-box" role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" onClick={(e) => e.stopPropagation()}>
              <h3 id="dlg-title">{dialog.title ?? "নিশ্চিত করুন"}</h3>
              {dialog.message && <p>{dialog.message}</p>}
              <div className="dialog-actions">
                <button type="button" className="state-btn is-ghost" onClick={() => close(false)}>
                  {dialog.cancelLabel ?? "বাতিল"}
                </button>
                <button type="button" className="state-btn is-danger" autoFocus onClick={() => close(true)}>
                  {dialog.confirmLabel ?? "নিশ্চিত"}
                </button>
              </div>
            </div>
          </div>
        )}
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <UiFeedbackProvider>");
  return ctx;
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used inside <UiFeedbackProvider>");
  return ctx;
}
