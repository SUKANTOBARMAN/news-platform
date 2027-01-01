import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/react";

import { resolveEmbed, type ResolvedEmbed } from "@/api/embeds";
import { PLATFORM_LABELS } from "@/lib/embedUrl";
import "@/components/editor/embed.css";

interface Pending { url: string; pos: number }

export function embedAttrs(r: ResolvedEmbed) {
  return { url: r.url, platform: r.provider, embedId: r.embedId ?? "", title: r.title ?? "", author: r.author ?? "", thumbnail: r.thumbnail ?? "", status: r.status };
}

/** লিংক পেস্ট করলে প্রিভিউসহ "এমবেড হিসেবে বসাবেন?" */
export default function EmbedPastePrompt({ editor }: { editor: Editor }) {
  const [p, setP] = useState<Pending | null>(null);
  const [r, setR] = useState<ResolvedEmbed | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<Pending>).detail;
      setP(d); setR(null); setBusy(true);
      resolveEmbed(d.url)
        .then(setR)
        .catch(() => setR(null))
        .finally(() => setBusy(false));
    };
    window.addEventListener("editor:embed-paste", on);
    return () => window.removeEventListener("editor:embed-paste", on);
  }, []);

  if (!p) return null;
  const close = () => setP(null);

  function plain() {
    if (!p) return;
    editor.chain().focus().insertContentAt(p.pos, { type: "text", text: p.url, marks: [{ type: "link", attrs: { href: p.url, target: "_blank", rel: "noopener noreferrer" } }] }).run();
    close();
  }
  function embed() {
    if (!p) return;
    const attrs = r && r.ok ? embedAttrs(r) : { url: p.url, platform: "twitter", status: "unchecked" };
    editor.chain().focus().insertContentAt(p.pos, { type: "socialEmbed", attrs }).run();
    close();
  }

  const label = r ? PLATFORM_LABELS[r.provider] : null;
  return (
    <div className="embed-prompt" role="dialog" aria-label="এমবেড হিসেবে বসাবেন?">
      <div className="embed-prompt-title">লিংকটি এমবেড হিসেবে বসাবেন?</div>
      <div className="embed-prompt-card">
        {r?.thumbnail && <img src={r.thumbnail} alt="" referrerPolicy="no-referrer" />}
        <div>
          {label && <span className="embed-chip">{label}</span>}
          <div className="embed-prompt-name">{busy ? "প্রিভিউ আনা হচ্ছে…" : r?.title || p.url}</div>
          {r?.author && <div className="embed-prompt-sub">{r.author}</div>}
          {r && r.reason && <div className="embed-prompt-sub">{r.reason}</div>}
        </div>
      </div>
      <div className="embed-prompt-actions">
        <button type="button" className="btn-primary" onClick={embed} disabled={busy || (!!r && !r.ok)}>এমবেড বসান</button>
        <button type="button" className="btn-secondary" onClick={plain}>সাধারণ লিংক থাকুক</button>
        <button type="button" className="btn-secondary" onClick={close}>বাতিল</button>
      </div>
    </div>
  );
}
