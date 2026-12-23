import type { Editor } from "@tiptap/react";

interface EditorFooterProps {
  editor: Editor;
}

const WORDS_PER_MINUTE = 200; // বাংলা/ইংরেজি গড় পড়ার গতির একটা যুক্তিসঙ্গত approximation

export default function EditorFooter({ editor }: EditorFooterProps) {
  const characterCount = editor.storage.characterCount.characters();
  const wordCount = editor.storage.characterCount.words();
  const readingMinutes = Math.max(1, Math.round(wordCount / WORDS_PER_MINUTE));

  return (
    <div className="editor-footer">
      <span>{wordCount} শব্দ</span>
      <span>{characterCount} অক্ষর</span>
      <span>~{readingMinutes} মিনিট পড়ার সময়</span>
    </div>
  );
}