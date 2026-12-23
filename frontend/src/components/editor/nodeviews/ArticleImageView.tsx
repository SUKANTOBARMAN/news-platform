import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { GripVertical, Trash2 } from "lucide-react";

import CaptionFields from "@/components/editor/nodeviews/CaptionFields";
import "@/components/editor/nodeviews/nodeviews.css";

export default function ArticleImageView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  const { src, alt, caption, credit, autoFocusCaption } = node.attrs;

  return (
    <NodeViewWrapper className={`img-nv ${selected ? "img-nv-selected" : ""}`}>
      <div className="img-nv-media">
        <img src={src} alt={alt || ""} className="img-nv-img" draggable={false} />

        <div className="img-nv-actions" contentEditable={false}>
          <span className="img-nv-btn img-nv-grip" data-drag-handle title="টেনে সরাও">
            <GripVertical size={15} />
          </span>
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