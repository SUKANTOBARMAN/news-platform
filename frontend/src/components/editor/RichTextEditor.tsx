import { useState } from "react";
import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import "@/components/editor/editor.css";
import "@/components/editor/richContent.css";

import AutosaveIndicator from "@/components/editor/AutosaveIndicator";
import BubbleToolbar from "@/components/editor/BubbleToolbar";
import EditorFooter from "@/components/editor/EditorFooter";
import EditorialCommentsSidebar from "@/components/editor/EditorialCommentsSidebar";
import { getEditorOnlyExtensions } from "@/components/editor/extensions/editorExtensions";
import FixedToolbar from "@/components/editor/FixedToolbar";
import MediaToolbarButtons from "@/components/editor/MediaToolbarButtons";
import TableOfContents from "@/components/editor/TableOfContents";
import { useDebouncedCallback } from "@/hooks/useDebounce";

interface RichTextEditorProps {
  content?: JSONContent | string;
  onChange: (content: JSONContent) => void;
  onAutosave?: (content: JSONContent) => Promise<void>;
  placeholder?: string;
  articleId?: number;
}

//  placeholder,
export default function RichTextEditor({
  content,
  onChange,
  onAutosave,
  articleId,
}: RichTextEditorProps) {
  const [autosaveStatus, setAutosaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [theme, setTheme] = useState<"light" | "dark">(
    () => (localStorage.getItem("editor_theme") as "light" | "dark") ?? "light",
  );
  const [activeCommentKey, setActiveCommentKey] = useState<string | null>(null);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem("editor_theme", next);
  }

  const debouncedAutosave = useDebouncedCallback(async (json: JSONContent) => {
    if (!onAutosave) return;
    setAutosaveStatus("saving");
    try {
      await onAutosave(json);
      setAutosaveStatus("saved");
    } catch {
      setAutosaveStatus("error");
    }
  }, 1200);

  const editor = useEditor({
    extensions: getEditorOnlyExtensions(),
    content: content ?? "",
    onUpdate: ({ editor }) => {
      const json = editor.getJSON();
      onChange(json);
      if (onAutosave) debouncedAutosave(json);
    },
  });

  if (!editor) return null;

  return (
    <div className="rich-text-editor-layout">
      <div className="rich-text-editor-wrapper">
        <div className={`rich-text-editor editor-theme-${theme}`}>
          <FixedToolbar editor={editor} theme={theme} onToggleTheme={toggleTheme} />
          <MediaToolbarButtons editor={editor} />
          <BubbleToolbar editor={editor} onCommentAdded={setActiveCommentKey} />
          <EditorContent editor={editor} className="editor-content-area" />
          <EditorFooter editor={editor} />
        </div>
        <TableOfContents editor={editor} />
        <AutosaveIndicator status={autosaveStatus} />
      </div>

      {articleId && (
        <EditorialCommentsSidebar
          articleId={articleId}
          editor={editor}
          activeCommentKey={activeCommentKey}
          onActiveCommentKeyChange={setActiveCommentKey}
        />
      )}
    </div>
  );
}