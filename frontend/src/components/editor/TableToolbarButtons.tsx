import type { Editor } from "@tiptap/react";
import { Table as TableIcon } from "lucide-react";

interface TableToolbarButtonsProps {
  editor: Editor;
}

export default function TableToolbarButtons({ editor }: TableToolbarButtonsProps) {
  const isInTable = editor.isActive("table");

  if (!isInTable) {
    return (
      <button
        type="button"
        className="icon-btn"
        onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
        title="টেবিল যোগ করো"
      >
        <TableIcon size={16} />
      </button>
    );
  }

  return (
    <>
      <button type="button" className="icon-btn icon-btn-text" onClick={() => editor.chain().focus().addColumnAfter().run()} title="কলাম যোগ করো">
        +কল
      </button>
      <button type="button" className="icon-btn icon-btn-text" onClick={() => editor.chain().focus().addRowAfter().run()} title="রো যোগ করো">
        +রো
      </button>
      <button type="button" className="icon-btn icon-btn-text" onClick={() => editor.chain().focus().deleteColumn().run()} title="কলাম মুছো">
        -কল
      </button>
      <button type="button" className="icon-btn icon-btn-text" onClick={() => editor.chain().focus().deleteRow().run()} title="রো মুছো">
        -রো
      </button>
      <button type="button" className="icon-btn icon-btn-text" onClick={() => editor.chain().focus().deleteTable().run()} title="টেবিল মুছো">
        ✕
      </button>
    </>
  );
}