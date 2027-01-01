import { useState } from "react";
import type { Editor } from "@tiptap/react";
import { Palette } from "lucide-react";

interface ColorPickerProps {
  editor: Editor;
}

const TEXT_COLORS = ["#1a1a2e", "#e94560", "#2e7d32", "#004085", "#856404", "#721c24"];
const HIGHLIGHT_COLORS = ["#fff3cd", "#d4edda", "#e8f4fd", "#f8d7da", "#e2e3e5"];

export default function ColorPicker({ editor }: ColorPickerProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="color-picker-container">
      <button type="button" className="icon-btn" onClick={() => setIsOpen(!isOpen)} title="টেক্সট রঙ / হাইলাইট">
        <Palette size={16} />
      </button>

      {isOpen && (
        <div className="color-picker-dropdown">
          <p className="color-picker-label">টেক্সট রঙ</p>
          <div className="color-swatches">
            {TEXT_COLORS.map((color) => (
              <button
                key={color}
                className="color-swatch"
                style={{ backgroundColor: color }}
                onClick={() => {
                  editor.chain().focus().setColor(color).run();
                  setIsOpen(false);
                }}
              />
            ))}
            <button
              className="color-swatch color-swatch-none"
              onClick={() => {
                editor.chain().focus().unsetColor().run();
                setIsOpen(false);
              }}
            >
              ✕
            </button>
          </div>

          <p className="color-picker-label">হাইলাইট</p>
          <div className="color-swatches">
            {HIGHLIGHT_COLORS.map((color) => (
              <button
                key={color}
                className="color-swatch"
                style={{ backgroundColor: color }}
                onClick={() => {
                  editor.chain().focus().toggleHighlight({ color }).run();
                  setIsOpen(false);
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}