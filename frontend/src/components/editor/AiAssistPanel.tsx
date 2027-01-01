import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { getAiStatus, runAiAssist, updateArticleMeta, type AiAction, type AiAssistResult } from "@/api/articles";
import { useToast } from "@/components/common/UiFeedback";

const ACTIONS: { key: AiAction; label: string }[] = [
  { key: "summarize", label: "সারসংক্ষেপ" },
  { key: "headlines", label: "শিরোনাম প্রস্তাব" },
  { key: "tags", label: "ট্যাগ প্রস্তাব" },
  { key: "proofread", label: "প্রুফরিড" },
  { key: "simplify", label: "সহজ ভাষায়" },
];

/** AI সহায়তা: শুধু প্রস্তাব দেয়, নিজে কিছু বদলায় না। সার্ভারে কনফিগার না থাকলে লুকানো থাকে। */
export default function AiAssistPanel({ articleId, onApplied }: { articleId: number; onApplied: () => void }) {
  const toast = useToast();
  const { data: status } = useQuery({ queryKey: ["ai-status"], queryFn: getAiStatus, staleTime: 5 * 60_000 });
  const [busy, setBusy] = useState<AiAction | null>(null);
  const [res, setRes] = useState<AiAssistResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!status?.enabled) return null;

  async function run(a: AiAction) {
    setBusy(a); setError(null); setRes(null);
    try {
      setRes(await runAiAssist(a, articleId));
    } catch (e) {
      const d = (e as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      setError(typeof d === "string" ? d : "AI সহায়তা পাওয়া যায়নি");
    } finally {
      setBusy(null);
    }
  }
  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => toast.success("কপি হয়েছে"));
  async function apply(patch: { headline?: string; excerpt?: string }) {
    await updateArticleMeta(articleId, patch);
    toast.success("বসানো হয়েছে");
    onApplied();
  }

  return (
    <div className="workspace-panel ai-panel">
      <h3 className="panel-title">✨ AI সহায়তা</h3>
      <p className="muted">ফলাফল শুধু প্রস্তাব — দেখে নিজে বসান। তথ্য আবার যাচাই করুন।</p>
      <div className="ai-actions">
        {ACTIONS.map((a) => (
          <button key={a.key} type="button" className="btn-secondary" disabled={busy !== null} onClick={() => run(a.key)}>
            {busy === a.key ? "ভাবছি…" : a.label}
          </button>
        ))}
      </div>
      {error && <p className="form-error">{error}</p>}
      {res?.result && (
        <div className="ai-result">
          <pre>{res.result}</pre>
          <div className="ai-actions">
            <button type="button" onClick={() => copy(res.result!)}>কপি</button>
            {res.action === "summarize" && <button type="button" onClick={() => apply({ excerpt: res.result!.slice(0, 300) })}>সারসংক্ষেপ হিসেবে বসান</button>}
          </div>
        </div>
      )}
      {res?.items && (
        <ul className="ai-result ai-items">
          {res.items.map((t) => (
            <li key={t}>
              <span>{t}</span>
              <button type="button" onClick={() => copy(t)}>কপি</button>
              {res.action === "headlines" && <button type="button" onClick={() => apply({ headline: t })}>শিরোনাম করুন</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
