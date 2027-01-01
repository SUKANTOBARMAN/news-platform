import { useState } from "react";
import type { Editor } from "@tiptap/react";
import { Check, X } from "lucide-react";

import { collectSuggestions } from "@/components/editor/extensions/Suggestions";

/** অমীমাংসিত সম্পাদনা-প্রস্তাবের তালিকা — প্রতিটি গ্রহণ/বাতিল, বা সব একসাথে */
export default function SuggestionsPanel({ editor, canResolve }: { editor: Editor; canResolve: boolean }) {
  const [open, setOpen] = useState(true);
  const items = collectSuggestions(editor.state.doc);
  const mode = Boolean((editor.storage as unknown as Record<string, { enabled?: boolean }>).suggestions?.enabled);
  if (!items.length && !mode) return null;

  return (
    <div className="suggest-bar" role="region" aria-label="সম্পাদনা-প্রস্তাব">
      <div className="suggest-head">
        <button type="button" className="suggest-toggle" onClick={() => setOpen((o) => !o)}>
          ✎ {mode ? "সাজেশন মোড চালু — " : ""}{items.length.toLocaleString("bn-BD")}টি প্রস্তাব {open ? "▴" : "▾"}
        </button>
        {canResolve && items.length > 0 && (
          <span className="suggest-all">
            <button type="button" onClick={() => editor.chain().focus().resolveAllSuggestions(true).run()}>সব গ্রহণ</button>
            <button type="button" onClick={() => editor.chain().focus().resolveAllSuggestions(false).run()}>সব বাতিল</button>
          </span>
        )}
      </div>
      {open && items.length > 0 && (
        <ul className="suggest-list">
          {items.map((it) => (
            <li key={`${it.from}-${it.kind}`}>
              <button
                type="button"
                className="suggest-item"
                onClick={() => editor.chain().focus().setTextSelection({ from: it.from, to: it.to }).scrollIntoView().run()}
              >
                <span className={`sg-tag ${it.kind === "add" ? "is-add" : "is-del"}`}>{it.kind === "add" ? "যোগ" : "বাদ"}</span>
                <span className="suggest-text">{it.text.length > 70 ? `${it.text.slice(0, 70)}…` : it.text}</span>
                {it.authorName && <span className="muted"> — {it.authorName}</span>}
              </button>
              {canResolve && (
                <span className="suggest-actions">
                  <button type="button" title="গ্রহণ" onClick={() => editor.chain().focus().resolveSuggestion(it.from, it.to, true).run()}><Check size={14} /></button>
                  <button type="button" title="বাতিল" onClick={() => editor.chain().focus().resolveSuggestion(it.from, it.to, false).run()}><X size={14} /></button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
