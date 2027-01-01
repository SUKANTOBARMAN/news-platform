import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { useEffect, useRef } from "react";
import { AlignCenter, AlignLeft, AlignRight, GripVertical, Maximize2, Trash2 } from "lucide-react";

import CaptionFields from "@/components/editor/nodeviews/CaptionFields";
import "@/components/editor/nodeviews/nodeviews.css";

export default function ArticleImageView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  const { src, alt, caption, credit, autoFocusCaption } = node.attrs;
  const align: string = ["left", "center", "right", "wide"].includes(node.attrs.align) ? node.attrs.align : "center";
  const width: number = Math.min(100, Math.max(20, Number(node.attrs.width) || 100));
  const wrapRef = useRef<HTMLDivElement>(null);

  // ডান-নিচের কোণা টেনে প্রস্থ বদলানো (কন্টেন্ট-প্রস্থের শতকরা হিসেবে সংরক্ষিত)
  function startResize(e: React.PointerEvent) {
    e.preventDefault();
    const box = wrapRef.current?.parentElement;
    if (!box) return;
    const full = box.getBoundingClientRect().width;
    const startX = e.clientX;
    const startW = (width / 100) * full;
    const move = (ev: PointerEvent) => {
      const pct = Math.round(((startW + (ev.clientX - startX)) / full) * 100);
      updateAttributes({ width: Math.min(100, Math.max(20, pct)) });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  // Tiptap নোড-ভিউয়ের বাইরের মোড়কই আসল ব্লক — ভাসমান/প্রস্থ সেখানেই বসাতে হয়, নইলে লেখা ছবি ঘিরে ঘোরে না
  useEffect(() => {
    const outer = wrapRef.current?.closest(".react-renderer") as HTMLElement | null;
    if (!outer) return;
    outer.style.float = align === "left" || align === "right" ? align : "none";
    outer.style.width = align === "wide" ? "" : `${width}%`;
    outer.style.maxWidth = align === "left" || align === "right" ? "60%" : "";
    outer.style.margin =
      align === "left" ? "0.3rem 1.2rem 0.8rem 0" : align === "right" ? "0.3rem 0 0.8rem 1.2rem" : "1.2rem auto";
    outer.style.clear = align === "left" || align === "right" ? "none" : "both";
  }, [align, width]);

  const setAlign = (a: string) => updateAttributes({ align: a });

  return (
    <NodeViewWrapper
      ref={wrapRef}
      className={`img-nv ${selected ? "img-nv-selected" : ""}`}
    >
      <div className="img-nv-media">
        <img src={src} alt={alt || ""} className="img-nv-img" draggable={false} />
        {align !== "wide" && <span className="img-nv-resize" contentEditable={false} onPointerDown={startResize} title="টেনে আকার বদলান" />}

        <div className="img-nv-actions" contentEditable={false}>
          <span className="img-nv-btn img-nv-grip" data-drag-handle title="টেনে সরাও">
            <GripVertical size={15} />
          </span>
          <button type="button" className={`img-nv-btn${align === "left" ? " is-on" : ""}`} onClick={() => setAlign("left")} title="বাঁয়ে (লেখা ডানে ঘুরবে)"><AlignLeft size={15} /></button>
          <button type="button" className={`img-nv-btn${align === "center" ? " is-on" : ""}`} onClick={() => setAlign("center")} title="মাঝখানে"><AlignCenter size={15} /></button>
          <button type="button" className={`img-nv-btn${align === "right" ? " is-on" : ""}`} onClick={() => setAlign("right")} title="ডানে (লেখা বাঁয়ে ঘুরবে)"><AlignRight size={15} /></button>
          <button type="button" className={`img-nv-btn${align === "wide" ? " is-on" : ""}`} onClick={() => setAlign("wide")} title="প্রশস্ত"><Maximize2 size={15} /></button>
          <select className="img-nv-size" value={String([25, 50, 75, 100].includes(width) ? width : "")} onChange={(e) => e.target.value && updateAttributes({ width: Number(e.target.value) })} title="আকার" aria-label="ছবির আকার">
            <option value="">{width}%</option>
            <option value="25">২৫%</option><option value="50">৫০%</option><option value="75">৭৫%</option><option value="100">১০০%</option>
          </select>
          <button type="button" className="img-nv-btn" onClick={deleteNode} title="ছবি মুছো">
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <CaptionFields
        caption={caption}
        credit={credit}
        alt={alt}
        onChange={(patch) => updateAttributes(patch)}
        autoFocus={autoFocusCaption}
        onAutoFocused={() => updateAttributes({ autoFocusCaption: false })}
      />
    </NodeViewWrapper>
  );
}