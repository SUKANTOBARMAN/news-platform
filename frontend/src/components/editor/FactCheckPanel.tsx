import { useState } from "react";
import type { Editor } from "@tiptap/react";
import { BadgeCheck, ShieldAlert, Trash2 } from "lucide-react";

import { collectFactChecks, type FactStatus } from "@/components/editor/extensions/FactCheck";

/** দাবি-যাচাই তালিকা: যাচাইকৃত / বিতর্কিত চিহ্ন, নোট, বা চিহ্ন সরানো */
export default function FactCheckPanel({ editor, canEdit }: { editor: Editor; canEdit: boolean }) {
  const [open, setOpen] = useState(true);
  const items = collectFactChecks(editor.state.doc);
  if (!items.length) return null;
  const left = items.filter((i) => i.status !== "verified").length;

  function setStatus(from: number, to: number, status: FactStatus, note?: string) {
    const { state, view } = editor;
    const tr = state.tr;
    const type = state.schema.marks.factCheck;
    state.doc.nodesBetween(from, to, (node, pos) => {
      if (!node.isText) return;
      const m = node.marks.find((x) => x.type === type);
      if (!m) return;
      const a = Math.max(pos, from), b = Math.min(pos + node.nodeSize, to);
      tr.removeMark(a, b, type).addMark(a, b, type.create({ ...m.attrs, status, note: note ?? m.attrs.note }));
    });
    view.dispatch(tr);
  }

  function remove(from: number, to: number) {
    editor.chain().focus().setTextSelection({ from, to }).unsetMark("factCheck").run();
  }

  return (
    <div className="fc-bar" role="region" aria-label="ফ্যাক্ট-চেক">
      <button type="button" className="suggest-toggle" onClick={() => setOpen((o) => !o)}>
        ⚑ ফ্যাক্ট-চেক — {left > 0 ? `${left.toLocaleString("bn-BD")}টি যাচাই বাকি` : "সব যাচাইকৃত"} {open ? "▴" : "▾"}
      </button>
      {open && (
        <ul className="suggest-list">
          {items.map((it) => (
            <li key={it.key} className="fc-item">
              <button type="button" className="suggest-item" onClick={() => editor.chain().focus().setTextSelection({ from: it.from, to: it.to }).scrollIntoView().run()}>
                <span className={`sg-tag fc-tag-${it.status}`}>{it.status === "verified" ? "যাচাইকৃত" : it.status === "disputed" ? "বিতর্কিত" : "যাচাই করুন"}</span>
                <span className="suggest-text">{it.text.length > 60 ? `${it.text.slice(0, 60)}…` : it.text}</span>
              </button>
              {canEdit && (
                <span className="suggest-actions">
                  <input
                    className="fc-note"
                    defaultValue={it.note}
                    placeholder="নোট/সূত্র"
                    onBlur={(e) => e.target.value !== it.note && setStatus(it.from, it.to, it.status, e.target.value)}
                    aria-label="নোট"
                  />
                  <button type="button" title="যাচাইকৃত" onClick={() => setStatus(it.from, it.to, "verified")}><BadgeCheck size={14} /></button>
                  <button type="button" title="বিতর্কিত" onClick={() => setStatus(it.from, it.to, "disputed")}><ShieldAlert size={14} /></button>
                  <button type="button" title="চিহ্ন সরান" onClick={() => remove(it.from, it.to)}><Trash2 size={14} /></button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
