import { resolveEmbed } from "@/api/embeds";
import { embedAttrs } from "@/components/editor/EmbedPastePrompt";
import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";

import { normalizeLink, parseAudio, parseSocial, parseYoutube } from "@/lib/editorUrl";

export type DialogKind = "link" | "youtube" | "audio" | "social";

interface Props {
  editor: Editor;
  kind: DialogKind | null;
  onClose: () => void;
}

const TITLES: Record<DialogKind, string> = {
  link: "লিংক",
  youtube: "YouTube ভিডিও",
  audio: "অডিও এম্বেড",
  social: "সোশ্যাল মিডিয়া পোস্ট",
};
const HINTS: Record<DialogKind, string> = {
  link: "যেমন: https://example.com/খবর — অথবা ইমেইল/ফোন নম্বর",
  youtube: "youtube.com বা youtu.be লিংক",
  audio: "অডিও ফাইলের সরাসরি লিংক (mp3, m4a…)",
  social: "ইউটিউব, ভিমিও, স্পটিফাই, সাউন্ডক্লাউড, X, ফেসবুক, ইনস্টাগ্রাম, টিকটক, টেলিগ্রাম পোস্টের লিংক",
};

/** window.prompt-এর বদলে সঠিক ডায়ালগ — যাচাইসহ, কারণ দেখায়; লিংক হলে বিদ্যমান লিংক সম্পাদনা/মোছা যায় */
export default function EditorDialog({ editor, kind, onClose }: Props) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [newTab, setNewTab] = useState(true);
  const [nofollow, setNofollow] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const editing = kind === "link" && editor.isActive("link");

  useEffect(() => {
    if (!kind) return;
    setError("");
    setTitle("");
    if (kind === "link") {
      const a = editor.getAttributes("link");
      setUrl(a.href ?? "");
      setNewTab(a.target ? a.target === "_blank" : true);
      setNofollow(String(a.rel ?? "").includes("nofollow"));
    } else {
      setUrl("");
    }
    setTimeout(() => input.current?.focus(), 30);
  }, [kind, editor]);

  if (!kind) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!kind) return;
    const chain = editor.chain().focus();
    if (kind === "link") {
      const href = normalizeLink(url);
      if (!href) return setError("লিংকটি সঠিক নয় — https://… দিয়ে লিখুন");
      const sel = editor.state.selection;
      const attrs = { href, target: newTab ? "_blank" : null, rel: nofollow ? "noopener noreferrer nofollow" : "noopener noreferrer" };
      if (sel.empty && !editor.isActive("link")) {
        chain.insertContent({ type: "text", text: url.trim(), marks: [{ type: "link", attrs }] }).run();
      } else {
        chain.extendMarkRange("link").setLink(attrs).run();
      }
    } else if (kind === "youtube") {
      const src = parseYoutube(url);
      if (!src) return setError("এটি YouTube লিংক নয়");
      chain.setYoutubeVideo({ src }).run();
    } else if (kind === "audio") {
      const src = parseAudio(url);
      if (!src) return setError("অডিওর লিংক সঠিক নয়");
      chain.insertContent({ type: "audioEmbed", attrs: { url: src, title: title.trim() } }).run();
    } else {
      const s = parseSocial(url);
      if (!s) return setError("এই ওয়েবসাইটের পোস্ট এম্বেড করা যায় না (তালিকাভুক্ত সোশ্যাল সাইটের লিংক দিন)");
      // সার্ভার থেকে শিরোনাম/লেখক/থাম্বনেইল আনা; না পেলে শুধু লিংক-কার্ড (অফলাইন/ব্যর্থ হলেও লেখা আটকায় না)
      let attrs: Record<string, unknown> = { ...s, status: "unchecked" };
      try {
        const r = await resolveEmbed(url.trim());
        if (r.ok) attrs = embedAttrs(r);
      } catch { /* ডিফল্ট */ }
      chain.insertContent({ type: "socialEmbed", attrs }).run();
    }
    onClose();
  }

  function removeLink() {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    onClose();
  }

  return (
    <div className="shortcuts-modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={TITLES[kind]}>
      <form className="editor-dialog" onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && onClose()}>
        <h3>{editing ? "লিংক সম্পাদনা" : TITLES[kind]}</h3>
        <label>
          ঠিকানা (URL)
          <input ref={input} value={url} onChange={(e) => { setUrl(e.target.value); setError(""); }} placeholder="https://" inputMode="url" autoComplete="off" />
        </label>
        <p className="editor-dialog-hint">{HINTS[kind]}</p>
        {kind === "audio" && (
          <label>
            শিরোনাম (ঐচ্ছিক)
            <input value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
        )}
        {kind === "link" && (
          <div className="editor-dialog-checks">
            <label><input type="checkbox" checked={newTab} onChange={(e) => setNewTab(e.target.checked)} /> নতুন ট্যাবে খুলবে</label>
            <label><input type="checkbox" checked={nofollow} onChange={(e) => setNofollow(e.target.checked)} /> nofollow (বিজ্ঞাপন/অচেনা সাইট)</label>
          </div>
        )}
        {error && <p className="editor-dialog-error" role="alert">{error}</p>}
        <div className="editor-dialog-actions">
          {editing && (
            <button type="button" className="btn-secondary editor-dialog-remove" onClick={removeLink}>লিংক সরান</button>
          )}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn-secondary" onClick={onClose}>বাতিল</button>
          <button type="submit" className="btn-primary">{editing ? "হালনাগাদ" : "যোগ করুন"}</button>
        </div>
      </form>
    </div>
  );
}
