import type { Editor } from "@tiptap/react";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import DictationButton from "@/components/editor/DictationButton";
import TranscribePanel from "@/components/editor/TranscribePanel";
import SpellCheckUI from "@/components/editor/SpellCheckUI";
import FindReplacePanel from "@/components/editor/FindReplacePanel";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code2,
  Highlighter,
  Info,
  Newspaper,
  ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  MessageCircle,
  Minus,
  Music,
  Moon,
  Quote,
  Redo2,
  Strikethrough,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Sun,
  Type,
  Underline as UnderlineIcon,
  Undo2,
  Video,
  PenLine,
  Superscript as CitationIcon,
} from "lucide-react";

import EditorDialog, { type DialogKind } from "@/components/editor/EditorDialog";
import TextToolsMenu from "@/components/editor/TextToolsMenu";
import KeyboardShortcutsModal from "@/components/editor/KeyboardShortcutsModal";
import TableToolbarButtons from "@/components/editor/TableToolbarButtons";
import ColorPicker from "@/components/editor/ColorPicker";
import GalleryToolbarButton from "@/components/editor/GalleryToolbarButton";

interface FixedToolbarProps {
  editor: Editor;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}

interface IconButtonProps {
  onClick: () => void;
  isActive?: boolean;
  title: string;
  disabled?: boolean;
  children: React.ReactNode;
}

function IconButton({ onClick, isActive, title, disabled, children }: IconButtonProps) {
  return (
    <button
      type="button"
      className={`icon-btn ${isActive ? "icon-btn-active" : ""}`}
      onClick={onClick}
      title={title}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <div className="toolbar-divider" />;
}

const suggestOn = (e: Editor) => Boolean((e.storage as unknown as Record<string, { enabled?: boolean }>).suggestions?.enabled);
const phoneticOn = (e: Editor) => Boolean((e.storage as unknown as Record<string, { enabled?: boolean }>).phoneticInput?.enabled);

export default function FixedToolbar({ editor, theme, onToggleTheme }: FixedToolbarProps) {
  const [showFindReplace, setShowFindReplace] = useState(false);
  
  function insertImage() {
    document.getElementById("rte-image-upload-trigger")?.click();
  }

  const [dialog, setDialog] = useState<DialogKind | null>(null);

  useEffect(() => {
    const open = (e: Event) => setDialog((e as CustomEvent<DialogKind>).detail);
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && editor.isFocused) {
        e.preventDefault();
        setDialog("link");
      }
    };
    window.addEventListener("editor:dialog", open);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("editor:dialog", open);
      window.removeEventListener("keydown", key);
    };
  }, [editor]);
  const insertYoutube = () => setDialog("youtube");
  const insertAudio = () => setDialog("audio");
  const insertSocialEmbed = () => setDialog("social");
  const insertLink = () => setDialog("link");

  function insertCitation() {
    editor.chain().focus().insertContent({ type: "citation", attrs: { text: "", url: "" } }).run();
  }

  function insertPullQuote() {
    editor.chain().focus().insertContent({ type: "pullQuote", content: [] }).run();
  }

  return (
    <>
    <div className="fixed-toolbar">
      <div className="toolbar-scroll">
        <div className="toolbar-group">
          <select
            className="style-select"
            aria-label="লেখার ধরন"
            title="লেখার ধরন"
            value={
              editor.isActive("heading", { level: 2 }) ? "h2"
              : editor.isActive("heading", { level: 3 }) ? "h3"
              : editor.isActive("heading", { level: 4 }) ? "h4"
              : editor.isActive("blockquote") ? "quote"
              : "p"
            }
            onChange={(e) => {
              const v = e.target.value;
              const c = editor.chain().focus();
              if (v === "p") c.setParagraph().run();
              else if (v === "quote") c.setParagraph().toggleBlockquote().run();
              else c.setHeading({ level: Number(v[1]) as 2 | 3 | 4 }).run();
            }}
          >
            <option value="p">সাধারণ অনুচ্ছেদ</option>
            <option value="h2">শিরোনাম ২</option>
            <option value="h3">উপ-শিরোনাম ৩</option>
            <option value="h4">উপ-শিরোনাম ৪</option>
            <option value="quote">উদ্ধৃতি</option>
          </select>
        </div>

        <Divider />

        <div className="toolbar-group">
          <IconButton onClick={() => editor.chain().focus().toggleBold().run()} isActive={editor.isActive("bold")} title="Bold (Ctrl+B)">
            <Bold size={16} />
          </IconButton>
          <IconButton onClick={() => editor.chain().focus().toggleItalic().run()} isActive={editor.isActive("italic")} title="Italic (Ctrl+I)">
            <Italic size={16} />
          </IconButton>
          <IconButton onClick={() => editor.chain().focus().toggleUnderline().run()} isActive={editor.isActive("underline")} title="Underline (Ctrl+U)">
            <UnderlineIcon size={16} />
          </IconButton>
          <IconButton onClick={() => editor.chain().focus().toggleStrike().run()} isActive={editor.isActive("strike")} title="Strikethrough">
            <Strikethrough size={16} />
          </IconButton>
          <IconButton onClick={() => editor.chain().focus().toggleHighlight().run()} isActive={editor.isActive("highlight")} title="Highlight">
            <Highlighter size={16} />
          </IconButton>
          <ColorPicker editor={editor} />
        </div>

        <Divider />

        <div className="toolbar-group">
          <IconButton onClick={() => editor.chain().focus().toggleSubscript().run()} isActive={editor.isActive("subscript")} title="Subscript">
            <SubscriptIcon size={16} />
          </IconButton>
          <IconButton onClick={() => editor.chain().focus().toggleSuperscript().run()} isActive={editor.isActive("superscript")} title="Superscript">
            <SuperscriptIcon size={16} />
          </IconButton>
        </div>

        <Divider />

        <div className="toolbar-group">
          <IconButton onClick={() => editor.chain().focus().setTextAlign("left").run()} isActive={editor.isActive({ textAlign: "left" })} title="বামে সাজাও">
            <AlignLeft size={16} />
          </IconButton>
          <IconButton onClick={() => editor.chain().focus().setTextAlign("center").run()} isActive={editor.isActive({ textAlign: "center" })} title="মাঝে সাজাও">
            <AlignCenter size={16} />
          </IconButton>
          <IconButton onClick={() => editor.chain().focus().setTextAlign("right").run()} isActive={editor.isActive({ textAlign: "right" })} title="ডানে সাজাও">
            <AlignRight size={16} />
          </IconButton>
          <IconButton onClick={() => editor.chain().focus().setTextAlign("justify").run()} isActive={editor.isActive({ textAlign: "justify" })} title="জাস্টিফাই">
            <AlignJustify size={16} />
          </IconButton>
        </div>

        <Divider />

        <div className="toolbar-group">
          <IconButton onClick={() => editor.chain().focus().toggleBulletList().run()} isActive={editor.isActive("bulletList")} title="বুলেট লিস্ট">
            <List size={16} />
          </IconButton>
          <IconButton onClick={() => editor.chain().focus().toggleOrderedList().run()} isActive={editor.isActive("orderedList")} title="নাম্বার লিস্ট">
            <ListOrdered size={16} />
          </IconButton>
          <IconButton onClick={() => editor.chain().focus().toggleBlockquote().run()} isActive={editor.isActive("blockquote")} title="উক্তি">
            <Quote size={16} />
          </IconButton>
          <IconButton onClick={() => (editor.chain().focus() as any).toggleCallout("info").run()} isActive={editor.isActive("callout")} title="তথ্যবাক্স (কলআউট)">
            <Info size={16} />
          </IconButton>
          <IconButton onClick={() => window.dispatchEvent(new CustomEvent("editor:related"))} title="এটাও পড়ুন কার্ড (অন্য লেখার লিংক-কার্ড)">
            <Newspaper size={16} />
          </IconButton>
          <IconButton onClick={insertPullQuote} title="Pull Quote (বড় হাইলাইটেড উক্তি)">
            <Type size={16} />
          </IconButton>
          <IconButton onClick={() => editor.chain().focus().toggleCodeBlock().run()} isActive={editor.isActive("codeBlock")} title="কোড ব্লক">
            <Code2 size={16} />
          </IconButton>
          <IconButton
            onClick={() =>
              editor
                .chain()
                .focus()
                .updateAttributes("paragraph", { dropCap: !editor.isActive("paragraph", { dropCap: true }) })
                .run()
            }
            isActive={editor.isActive("paragraph", { dropCap: true })}
            title="Drop Cap"
          >
            <span className="drop-cap-icon">A</span>
          </IconButton>
        </div>

        <Divider />

        <div className="toolbar-group">
          <IconButton onClick={insertImage} title="ছবি যোগ করো">
            <ImageIcon size={16} />
          </IconButton>
          <GalleryToolbarButton editor={editor} />
          <IconButton onClick={insertYoutube} title="YouTube ভিডিও">
            <Video size={16} />
          </IconButton>
          <IconButton onClick={insertAudio} title="অডিও এম্বেড করো">
            <Music size={16} />
          </IconButton>
          <IconButton onClick={insertSocialEmbed} title="সোশ্যাল মিডিয়া এম্বেড (Twitter/X)">
            <MessageCircle size={16} />
          </IconButton>
          <IconButton onClick={insertLink} isActive={editor.isActive("link")} title="লিংক (Ctrl+K)">
            <Link2 size={16} />
          </IconButton>
          <IconButton onClick={insertCitation} title="ফুটনোট/সাইটেশন">
            <CitationIcon size={16} />
          </IconButton>
          <TableToolbarButtons editor={editor} />
        </div>

        <Divider />

        <div className="toolbar-group">
          <IconButton onClick={() => editor.chain().focus().setHorizontalRule().run()} title="বিভাজক রেখা">
            <Minus size={16} />
          </IconButton>
          <IconButton onClick={() => editor.chain().focus().undo().run()} title="Undo (Ctrl+Z)">
            <Undo2 size={16} />
          </IconButton>
          <IconButton onClick={() => editor.chain().focus().redo().run()} title="Redo (Ctrl+Y)">
            <Redo2 size={16} />
          </IconButton>
        </div>
      </div>

      <div className="toolbar-group toolbar-group-end">
          <button
            type="button"
            className={`icon-btn${suggestOn(editor) ? " icon-btn-active" : ""}`}
            title="সাজেশন মোড (ট্র্যাক চেঞ্জেস) — পরিবর্তন প্রস্তাব হিসেবে থাকবে, সরাসরি বসবে না"
            aria-pressed={suggestOn(editor)}
            onClick={() => editor.chain().focus().setSuggestMode(!suggestOn(editor)).run()}
          >
            <PenLine size={16} />
          </button>
          <button
            type="button"
            className={`icon-btn phonetic-btn${phoneticOn(editor) ? " icon-btn-active" : ""}`}
            title="ফোনেটিক বাংলা টাইপিং (অভ্র-স্টাইল) — Ctrl+Shift+B"
            aria-pressed={phoneticOn(editor)}
            onClick={() => editor.chain().focus().setPhonetic().run()}
          >
            অ
          </button>
          <TextToolsMenu editor={editor} />
          <SpellCheckUI editor={editor} />
          <DictationButton editor={editor} />
          <TranscribePanel editor={editor} />
          <button type="button" className="icon-btn" onClick={() => setShowFindReplace(!showFindReplace)} title="খুঁজো ও বদলাও">
            <Search size={16} />
          </button>
          <IconButton onClick={onToggleTheme} title="থিম বদলাও">
            {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
          </IconButton>
          <KeyboardShortcutsModal />
      </div>
    </div>

      {showFindReplace && <FindReplacePanel editor={editor} onClose={() => setShowFindReplace(false)} />}
      <EditorDialog editor={editor} kind={dialog} onClose={() => setDialog(null)} />
    </>
  );
}