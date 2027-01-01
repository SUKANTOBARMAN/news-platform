import type { Editor } from "@tiptap/react";
import { MessageSquarePlus } from "lucide-react";

interface CommentToolbarButtonProps {
  editor: Editor;
  onCommentAdded: (commentKey: string) => void;
}

/**
 * টেক্সট সিলেক্ট করা থাকলেই সক্রিয় হয় (বাবল টুলবারের পাশে) -- ক্লিক করলে
 * একটা নতুন UUID জেনারেট করে সেই সিলেকশনে mark বসায়, তারপর সাইডবার প্যানেল
 * খুলে দেয় (onCommentAdded কলব্যাক দিয়ে) যেখানে ইউজার আসল কমেন্ট টেক্সট
 * লিখবে।
 */
export default function CommentToolbarButton({ editor, onCommentAdded }: CommentToolbarButtonProps) {
  function handleClick() {
    if (editor.state.selection.empty) return;
    const commentKey = crypto.randomUUID();
    editor.chain().focus().setMark("editorialComment", { commentKey }).run();
    onCommentAdded(commentKey);
  }

  return (
    <button onClick={handleClick} title="এডিটোরিয়াল নোট যোগ করো">
      <MessageSquarePlus size={14} />
    </button>
  );
}