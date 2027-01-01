import { useRef, useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { Trash2 } from "lucide-react";

import { uploadMedia } from "@/api/media";
import { getMediaUrl } from "@/lib/utils";

export default function BeforeAfterView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  const a = node.attrs as Record<string, string>;
  const [busy, setBusy] = useState<"before" | "after" | null>(null);
  const [err, setErr] = useState("");
  const refs = { before: useRef<HTMLInputElement>(null), after: useRef<HTMLInputElement>(null) };

  async function pick(side: "before" | "after", e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy(side); setErr("");
    try {
      const asset = await uploadMedia(f);
      updateAttributes({ [side]: getMediaUrl(asset.file_path), ...(a.alt ? {} : { alt: asset.alt_text ?? "" }) });
    } catch { setErr("ছবি আপলোড করা যায়নি"); }
    finally { setBusy(null); e.target.value = ""; }
  }

  const slot = (side: "before" | "after", labelKey: "beforeLabel" | "afterLabel") => (
    <div className="ba-pane">
      {a[side] ? <img src={a[side]} alt="" /> : <div className="ba-empty">ছবি নেই</div>}
      <input className="ba-label-input" value={a[labelKey]} maxLength={40} onChange={(e) => updateAttributes({ [labelKey]: e.target.value })} aria-label="লেবেল" />
      <button type="button" className="ba-btn" disabled={busy !== null} onClick={() => refs[side].current?.click()}>
        {busy === side ? "আপলোড হচ্ছে…" : a[side] ? "ছবি বদলান" : "ছবি বাছুন"}
      </button>
      <input ref={refs[side]} type="file" accept="image/*" hidden onChange={(e) => pick(side, e)} />
    </div>
  );

  return (
    <NodeViewWrapper className={`before-after-edit${selected ? " is-selected" : ""}`} data-drag-handle>
      <div className="ba-top"><b>আগে–পরে ছবি</b><button type="button" onClick={deleteNode} title="মুছুন" aria-label="মুছুন"><Trash2 size={14} /></button></div>
      <div className="ba-grid">{slot("before", "beforeLabel")}{slot("after", "afterLabel")}</div>
      <input className="ba-text" value={a.alt} placeholder="alt টেক্সট (ছবির বিবরণ)" onChange={(e) => updateAttributes({ alt: e.target.value })} />
      <input className="ba-text" value={a.caption} placeholder="ক্যাপশন" onChange={(e) => updateAttributes({ caption: e.target.value })} />
      {err && <p className="ba-err" role="alert">{err}</p>}
    </NodeViewWrapper>
  );
}
