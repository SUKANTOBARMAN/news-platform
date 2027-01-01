import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/react";
import { X } from "lucide-react";

import { useToast } from "@/components/common/UiFeedback";
import { applyTextTool } from "@/lib/banglaText";
import { applyFix, proofread, type ProofIssue } from "@/lib/banglaProof";

const KIND: Record<ProofIssue["kind"], string> = {
  punct: "যতিচিহ্ন", typo: "বানান", repeat: "পুনরাবৃত্তি", bijoy: "ফন্ট", style: "স্টাইল",
};

/** লেখা পরীক্ষা: যতিচিহ্ন, সাধারণ বানান-ভুল, পুনরাবৃত্ত শব্দ ও Bijoy ফন্ট চিহ্নিত করে */
export default function ProofPanel({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const toast = useToast();
  const [issues, setIssues] = useState<ProofIssue[]>(() => proofread(editor));
  const rerun = () => setIssues(proofread(editor));

  useEffect(() => {
    const t = setTimeout(rerun, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function jump(i: ProofIssue) {
    editor.chain().focus().setTextSelection({ from: i.from, to: Math.max(i.to, i.from) }).scrollIntoView().run();
  }
  function fix(i: ProofIssue) {
    applyFix(editor, i);
    rerun();
  }
  function fixAll() {
    // শেষ থেকে শুরুর দিকে ঠিক করলে অবস্থান নড়ে না
    const fixable = [...issues].filter((x) => x.fix !== undefined && x.kind !== "repeat" && x.kind !== "bijoy").reverse();
    fixable.forEach((x) => applyFix(editor, x));
    toast.success(`${fixable.length.toLocaleString("bn-BD")}টি সংশোধন প্রয়োগ হয়েছে`);
    rerun();
  }

  return (
    <aside className="proof-panel" role="dialog" aria-label="লেখা পরীক্ষা">
      <header>
        <strong>লেখা পরীক্ষা</strong>
        <span className="muted">{issues.length ? `${issues.length.toLocaleString("bn-BD")}টি পরামর্শ` : "কোনো সমস্যা পাওয়া যায়নি ✅"}</span>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="বন্ধ করুন"><X size={14} /></button>
      </header>
      {issues.length > 0 && (
        <div className="proof-actions">
          <button type="button" onClick={fixAll}>সব স্বয়ংক্রিয় ঠিক করুন</button>
          <button type="button" onClick={rerun}>আবার পরীক্ষা</button>
        </div>
      )}
      <ul>
        {issues.slice(0, 200).map((i, k) => (
          <li key={`${i.from}-${k}`}>
            <button type="button" className="proof-msg" onClick={() => jump(i)}>
              <span className={`proof-kind k-${i.kind}`}>{KIND[i.kind]}</span> {i.message}
            </button>
            {i.kind === "bijoy" ? (
              <button type="button" className="proof-fix" onClick={() => { editor.chain().focus().setTextSelection({ from: i.from, to: i.to }).run(); applyTextTool(editor, "bijoy"); rerun(); }}>রূপান্তর</button>
            ) : i.fix !== undefined ? (
              <button type="button" className="proof-fix" onClick={() => fix(i)}>{i.fix === "" ? "মুছুন" : "ঠিক করুন"}</button>
            ) : null}
          </li>
        ))}
      </ul>
      <p className="muted proof-note">এটি পূর্ণ বানান-অভিধান নয়; নিশ্চিত সাধারণ ভুল ও যতিচিহ্ন ধরে।</p>
    </aside>
  );
}
