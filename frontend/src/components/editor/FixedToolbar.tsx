import type { Editor } from "@tiptap/react";
import { useState } from "react";
import { Search } from "lucide-react";
import FindReplacePanel from "@/components/editor/FindReplacePanel";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Highlighter,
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
  Superscript as CitationIcon,
} from "lucide-react";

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

export default function FixedToolbar({ editor, theme, onToggleTheme }: FixedToolbarProps) {
  const [showFindReplace, setShowFindReplace] = useState(false);
  
  function insertImage() {
    document.getElementById("rte-image-upload-trigger")?.click();
  }

  function insertYoutube() {
    const url = window.prompt("YouTube ভিডিওর URL দাও:");
    if (url) editor.chain().focus().setYoutubeVideo({ src: url }).run();
  }

  function insertAudio() {
    const url = window.prompt("অডিও ফাইলের URL দাও:");
    if (!url) return;
    const title = window.prompt("অডিও ক্লিপের শিরোনাম (ঐচ্ছিক):") ?? "";
    editor.chain().focus().insertContent({ type: "audioEmbed", attrs: { url, title } }).run();
  }

  function insertSocialEmbed() {
    const url = window.prompt("Twitter/X পোস্টের URL দাও:");
    if (url) editor.chain().focus().insertContent({ type: "socialEmbed", attrs: { url, platform: "twitter" } }).run();
  }

  function insertLink() {
    const url = window.prompt("লিংকের URL দাও:");
    if (url) editor.chain().focus().setLink({ href: url }).run();
  }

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
          <IconButton onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} isActive={editor.isActive("heading", { level: 1 })} title="হেডিং ১">
            <Heading1 size={16} />
          </IconButton>
          <IconButton onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} isActive={editor.isActive("heading", { level: 2 })} title="হেডিং ২">
            <Heading2 size={16} />
          </IconButton>
          <IconButton onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} isActive={editor.isActive("heading", { level: 3 })} title="হেডিং ৩">
            <Heading3 size={16} />
          </IconButton>
          <IconButton onClick={() => editor.chain().focus().toggleHeading({ level: 4 }).run()} isActive={editor.isActive("heading", { level: 4 })} title="হেডিং ৪">
            <Heading4 size={16} />
          </IconButton>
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
          <IconButton onClick={insertLink} title="লিংক">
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
    </>
  );
}