import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { Wand2 } from "lucide-react";

import ProofPanel from "@/components/editor/ProofPanel";

import { useToast } from "@/components/common/UiFeedback";
import { applyTextTool, type TextTool } from "@/lib/banglaText";

/** বাংলা লেখার সহায়ক + Word (.docx) আমদানি */
export default function TextToolsMenu({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false);
  const [proof, setProof] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  function run(tool: TextTool, label: string) {
    setOpen(false);
    const n = applyTextTool(editor, tool);
    toast.success(n ? `${label} — ${n.toLocaleString("bn-BD")} জায়গায় প্রয়োগ হয়েছে` : `${label} — বদলানোর কিছু পাওয়া যায়নি`);
  }

  async function importDocx(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const mammoth = await import("mammoth/mammoth.browser");
      const result = await mammoth.convertToHtml(
        { arrayBuffer: await file.arrayBuffer() },
        { styleMap: ["p[style-name='Heading 1'] => h2:fresh", "p[style-name='Title'] => h2:fresh"], ignoreEmptyParagraphs: true } as never,
      );
      if (!result.value.trim()) throw new Error("empty");
      editor.chain().focus().insertContent(result.value).run();
      toast.success("Word ফাইলের লেখা যোগ হয়েছে — ছবি থাকলে আলাদা করে যোগ করুন");
    } catch {
      toast.error("Word ফাইলটি পড়া যায়নি (শুধু .docx সমর্থিত)");
    }
  }

  const scope = editor.state.selection.empty ? "পুরো লেখায়" : "নির্বাচিত অংশে";

  return (
    <div className="toolbar-menu" ref={ref}>
      <button type="button" className="icon-btn" title="বাংলা সহায়ক ও আমদানি" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Wand2 size={16} />
      </button>
      {open && (
        <div className="toolbar-menu-pop" role="menu">
          <button type="button" role="menuitem" onClick={() => run("bn-digits", "বাংলা সংখ্যা")}>১২৩ → বাংলা সংখ্যা ({scope})</button>
          <button type="button" role="menuitem" onClick={() => run("en-digits", "ইংরেজি সংখ্যা")}>১২৩ → ইংরেজি সংখ্যা ({scope})</button>
          <button type="button" role="menuitem" onClick={() => run("tidy", "লেখা পরিষ্কার")}>ফাঁক/দাঁড়ি/উদ্ধৃতিচিহ্ন ঠিক করুন ({scope})</button>
          <button type="button" role="menuitem" onClick={() => run("bijoy", "Bijoy → ইউনিকোড")}>Bijoy (পুরনো ফন্ট) → ইউনিকোড ({scope})</button>
          <button type="button" role="menuitem" onClick={() => { setOpen(false); setProof(true); }}>লেখা পরীক্ষা (যতিচিহ্ন ও সাধারণ ভুল)…</button>
          <div className="menu-sep" />
          <button type="button" role="menuitem" onClick={() => { setOpen(false); fileRef.current?.click(); }}>Word (.docx) থেকে আনুন…</button>
        </div>
      )}
      {proof && <ProofPanel editor={editor} onClose={() => setProof(false)} />}
      <input ref={fileRef} type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onChange={importDocx} />
    </div>
  );
}
