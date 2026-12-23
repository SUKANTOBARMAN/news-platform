import { useState } from "react";
import ImageUploader from "@/components/common/ImageUploader";
import RichTextEditor from "@/components/editor/RichTextEditor"; // 1. Import
import { getMediaUrl } from "@/lib/utils";
import type { ArticleBlock, MediaAsset } from "@/types";
import type { JSONContent } from "@tiptap/react";

interface BlockEditorProps {
  blocks: ArticleBlock[];
  onAddBlock: (blockType: string, content: Record<string, unknown>) => void;
  onDeleteBlock: (blockId: number) => void;
  isAdding: boolean;
}

export default function BlockEditor({ blocks, onAddBlock, onDeleteBlock, isAdding }: BlockEditorProps) {
  const [blockType, setBlockType] = useState("paragraph");
  const [editorContent, setEditorContent] = useState<JSONContent | string>(""); // Rich Text State

  function handleAddTextBlock() {
    if (!editorContent) return;
    // Tiptap JSON Object বা HTML string ব্যাকএন্ডে পাঠানো
    onAddBlock(blockType, { text: editorContent });
    setEditorContent("");
  }

  function handleImageUploaded(asset: MediaAsset) {
    onAddBlock("image", {
      media_asset_id: asset.id,
      url: getMediaUrl(asset.file_path),
      alt_text: asset.alt_text,
    });
  }

  function renderBlockPreview(block: ArticleBlock) {
    if (block.block_type === "image") {
      const url = String(block.content.url ?? "");
      return (
        <div>
          <img src={url} alt={String(block.content.alt_text ?? "")} className="block-image-preview" />
        </div>
      );
    }
    return <p>{typeof block.content.text === "string" ? block.content.text : JSON.stringify(block.content.text)}</p>;
  }

  return (
    <div className="block-editor">
      <h3>কনটেন্ট ব্লক ({blocks.length})</h3>

      <div className="blocks-list">
        {blocks
          .slice()
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((block) => (
            <div key={block.id} className={`block-item block-type-${block.block_type}`}>
              <span className="block-type-label">{block.block_type}</span>
              {renderBlockPreview(block)}
              <button className="link-button block-delete" onClick={() => onDeleteBlock(block.id)}>
                মুছে ফেলো
              </button>
            </div>
          ))}
        {blocks.length === 0 && <p className="no-blocks">এখনো কোনো ব্লক যোগ করা হয়নি।</p>}
      </div>

      <div className="block-add-form">
        <select value={blockType} onChange={(e) => setBlockType(e.target.value)}>
          <option value="paragraph">প্যারাগ্রাফ / টেক্সট</option>
          <option value="image">ছবি</option>
        </select>

        {blockType === "image" ? (
          <ImageUploader onUploaded={handleImageUploaded} />
        ) : (
          <>
            {/* textarea বদলে RichTextEditor বসানো হলো */}
            <RichTextEditor
              content={editorContent}
              onChange={(json) => setEditorContent(json)}
              placeholder="সংবাদের এই ব্লকের বক্তব্য লিখুন..."
            />
            
            <button
              className="btn-primary"
              onClick={handleAddTextBlock}
              disabled={isAdding || !editorContent}
            >
              {isAdding ? "যোগ হচ্ছে..." : "ব্লক যোগ করো"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}