import type { Editor } from "@tiptap/react";

import AutosaveIndicator, { type AutosaveStatus } from "@/components/editor/AutosaveIndicator";

interface EditorFooterProps {
  editor: Editor;
  status?: AutosaveStatus;
}

const WORDS_PER_MINUTE = 200; // বাংলা/ইংরেজি গড় পড়ার গতির একটা যুক্তিসঙ্গত approximation

export default function EditorFooter({ editor, status = "idle" }: EditorFooterProps) {
  const characterCount = editor.storage.characterCount.characters();
  const wordCount = editor.storage.characterCount.words();
  const readingMinutes = Math.max(1, Math.round(wordCount / WORDS_PER_MINUTE));
  const sel = editor.state.selection;
  const selWords = sel.empty ? 0 : editor.state.doc.textBetween(sel.from, sel.to, " ").trim().split(/\s+/).filter(Boolean).length;

  return (
    <div className="editor-footer">
      <span>{wordCount.toLocaleString("bn-BD")} শব্দ</span>
      <span>{characterCount.toLocaleString("bn-BD")} অক্ষর</span>
      <span>~{readingMinutes.toLocaleString("bn-BD")} মিনিট পড়ার সময়</span>
      {selWords > 0 && <span>নির্বাচিত: {selWords.toLocaleString("bn-BD")} শব্দ</span>}
      <span style={{ marginLeft: "auto" }}>
        <AutosaveIndicator status={status} />
      </span>
    </div>
  );
}
