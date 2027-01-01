import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/react";

interface HeadingItem {
  id: string;
  text: string;
  level: number;
}

interface TableOfContentsProps {
  editor: Editor;
}

/**
 * Tiptap PRO-এর official "table-of-contents" extension (পেইড) ব্যবহার না
 * করে, ডকুমেন্ট ট্রি scan করে নিজেই heading list বানানো হচ্ছে -- editor
 * আপডেট হলেই (onUpdate/onSelectionUpdate) রিফ্রেশ হয়। লম্বা আর্টিকেলে
 * (৫+ হেডিং) কার্যকর, ছোট আর্টিকেলে দেখানো হয় না।
 */
export default function TableOfContents({ editor }: TableOfContentsProps) {
  const [headings, setHeadings] = useState<HeadingItem[]>([]);

  useEffect(() => {
    function extractHeadings() {
      const items: HeadingItem[] = [];
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === "heading") {
          items.push({
            id: `heading-${pos}`,
            text: node.textContent,
            level: node.attrs.level,
          });
        }
      });
      setHeadings(items);
    }

    extractHeadings();
    editor.on("update", extractHeadings);
    return () => {
      editor.off("update", extractHeadings);
    };
  }, [editor]);

  function scrollToHeading(headingId: string) {
    const pos = Number(headingId.replace("heading-", ""));
    editor.commands.focus(pos);
    const dom = editor.view.domAtPos(pos).node as HTMLElement;
    dom?.scrollIntoView?.({ behavior: "smooth", block: "center" });
  }

  if (headings.length < 3) return null; // ছোট আর্টিকেলে দরকার নেই

  return (
    <div className="table-of-contents">
      <p className="toc-heading">সূচিপত্র</p>
      {headings.map((h) => (
        <button
          key={h.id}
          className={`toc-item toc-level-${h.level}`}
          onClick={() => scrollToHeading(h.id)}
        >
          {h.text || "(শিরোনামহীন)"}
        </button>
      ))}
    </div>
  );
}