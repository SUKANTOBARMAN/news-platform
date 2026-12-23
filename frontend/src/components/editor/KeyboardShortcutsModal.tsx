import { useState } from "react";

const SHORTCUTS: { keys: string; action: string }[] = [
  { keys: "Ctrl+B", action: "Bold" },
  { keys: "Ctrl+I", action: "Italic" },
  { keys: "Ctrl+U", action: "Underline" },
  { keys: "Ctrl+Shift+S", action: "Strikethrough" },
  { keys: "Ctrl+Alt+1..4", action: "হেডিং ১-৪" },
  { keys: "Ctrl+Shift+7", action: "নাম্বার লিস্ট" },
  { keys: "Ctrl+Shift+8", action: "বুলেট লিস্ট" },
  { keys: "Ctrl+Shift+B", action: "Blockquote" },
  { keys: "Ctrl+Z / Ctrl+Y", action: "Undo / Redo" },
  { keys: "Ctrl+K", action: "লিংক (টুলবার বাটন দিয়ে)" },
  { keys: "/", action: "স্ল্যাশ কমান্ড মেনু" },
];

export default function KeyboardShortcutsModal() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button type="button" className="toolbar-btn" onClick={() => setIsOpen(true)} title="কীবোর্ড শর্টকাট">
        ⌨
      </button>

      {isOpen && (
        <div className="shortcuts-modal-overlay" onClick={() => setIsOpen(false)}>
          <div className="shortcuts-modal" onClick={(e) => e.stopPropagation()}>
            <div className="shortcuts-modal-header">
              <h3>কীবোর্ড শর্টকাট</h3>
              <button className="link-button" onClick={() => setIsOpen(false)}>
                ✕
              </button>
            </div>
            <table className="shortcuts-table">
              <tbody>
                {SHORTCUTS.map((s) => (
                  <tr key={s.keys}>
                    <td>
                      <code>{s.keys}</code>
                    </td>
                    <td>{s.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}