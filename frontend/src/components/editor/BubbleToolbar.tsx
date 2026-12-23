import { BubbleMenu } from "@tiptap/react/menus";
import type { Editor } from "@tiptap/react";
import { Bold, Highlighter, Italic, Strikethrough, Underline as UnderlineIcon } from "lucide-react";

import CommentToolbarButton from "@/components/editor/CommentToolbarButton";

interface BubbleToolbarProps {
  editor: Editor;
  onCommentAdded?: (commentKey: string) => void;
}

export default function BubbleToolbar({ editor, onCommentAdded }: BubbleToolbarProps) {
  return (
    <BubbleMenu editor={editor} className="bubble-toolbar">
      <button className={editor.isActive("bold") ? "bubble-btn-active" : ""} onClick={() => editor.chain().focus().toggleBold().run()}>
        <Bold size={14} />
      </button>
      <button className={editor.isActive("italic") ? "bubble-btn-active" : ""} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <Italic size={14} />
      </button>
      <button className={editor.isActive("underline") ? "bubble-btn-active" : ""} onClick={() => editor.chain().focus().toggleUnderline().run()}>
        <UnderlineIcon size={14} />
      </button>
      <button className={editor.isActive("strike") ? "bubble-btn-active" : ""} onClick={() => editor.chain().focus().toggleStrike().run()}>
        <Strikethrough size={14} />
      </button>
      <button className={editor.isActive("highlight") ? "bubble-btn-active" : ""} onClick={() => editor.chain().focus().toggleHighlight().run()}>
        <Highlighter size={14} />
      </button>
      {onCommentAdded && <CommentToolbarButton editor={editor} onCommentAdded={onCommentAdded} />}
    </BubbleMenu>
  );
}