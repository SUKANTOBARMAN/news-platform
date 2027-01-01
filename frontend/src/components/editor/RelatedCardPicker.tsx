import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";

import { searchLinkableArticles, type LinkableArticle } from "@/api/articles";

/** "এটাও পড়ুন" — প্রকাশিত লেখা খুঁজে কার্ড বসানো */
export default function RelatedCardPicker({ editor, open, onClose, currentArticleId }: { editor: Editor; open: boolean; onClose: () => void; currentArticleId?: number }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<LinkableArticle[]>([]);
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQ("");
    setTimeout(() => input.current?.focus(), 30);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoading(true);
    const t = setTimeout(() => {
      searchLinkableArticles(q)
        .then((r) => alive && setItems(r.filter((a) => a.id !== currentArticleId)))
        .catch(() => alive && setItems([]))
        .finally(() => alive && setLoading(false));
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [q, open, currentArticleId]);

  if (!open) return null;

  function pick(a: LinkableArticle) {
    editor.chain().focus().insertContent({ type: "relatedCard", attrs: { articleId: a.id, slug: a.slug, headline: a.headline, image: a.image || "" } }).run();
    onClose();
  }

  return (
    <div className="shortcuts-modal-overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="editor-dialog rc-picker" role="dialog" aria-modal="true" aria-label="এটাও পড়ুন কার্ড">
        <h3>এটাও পড়ুন — লেখা বেছে নিন</h3>
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="শিরোনাম বা স্ল্যাগ দিয়ে খুঁজুন…" onKeyDown={(e) => e.key === "Escape" && onClose()} />
        <ul className="rc-results">
          {items.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => pick(a)}>
                {a.image ? <img src={a.image} alt="" /> : <span className="rc-noimg" />}
                <span>{a.headline}</span>
              </button>
            </li>
          ))}
          {!loading && items.length === 0 && <li className="muted rc-empty">কোনো প্রকাশিত লেখা পাওয়া যায়নি</li>}
        </ul>
        <div className="editor-dialog-actions"><button type="button" onClick={onClose}>বাতিল</button></div>
      </div>
    </div>
  );
}
