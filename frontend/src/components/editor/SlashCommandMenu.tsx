import { forwardRef, useEffect, useImperativeHandle, useState } from "react";

import type { SlashCommandItem } from "@/components/editor/extensions/slashCommandItems";

interface SlashCommandMenuProps {
  items: SlashCommandItem[];
  command: (item: SlashCommandItem) => void;
}

export interface SlashCommandMenuHandle {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean;
}

/**
 * @tiptap/suggestion-এর render() কলব্যাক থেকে ব্যবহৃত হয় -- ref দিয়ে
 * keyboard navigation (↑↓ Enter) বাইরে থেকে কন্ট্রোল করা যায়, কারণ Tiptap
 * নিজেই keydown event এই কম্পোনেন্টের বাইরে থেকে ধরে।
 */
const SlashCommandMenu = forwardRef<SlashCommandMenuHandle, SlashCommandMenuProps>(
  ({ items, command }, ref) => {
    const [selectedIndex, setSelectedIndex] = useState(0);

    useEffect(() => setSelectedIndex(0), [items]);

    function selectItem(index: number) {
      const item = items[index];
      if (item) command(item);
    }

    useImperativeHandle(ref, () => ({
      onKeyDown: ({ event }) => {
        if (event.key === "ArrowUp") {
          setSelectedIndex((prev) => (prev + items.length - 1) % items.length);
          return true;
        }
        if (event.key === "ArrowDown") {
          setSelectedIndex((prev) => (prev + 1) % items.length);
          return true;
        }
        if (event.key === "Enter") {
          selectItem(selectedIndex);
          return true;
        }
        return false;
      },
    }));

    if (items.length === 0) {
      return <div className="slash-menu slash-menu-empty">কোনো মিল পাওয়া যায়নি</div>;
    }

    return (
      <div className="slash-menu">
        {items.map((item, index) => (
          <button
            key={item.title}
            className={`slash-menu-item ${index === selectedIndex ? "slash-menu-item-active" : ""}`}
            onClick={() => selectItem(index)}
            onMouseEnter={() => setSelectedIndex(index)}
          >
            <span className="slash-menu-icon">{item.icon}</span>
            <span className="slash-menu-text">
              <span className="slash-menu-title">{item.title}</span>
              <span className="slash-menu-description">{item.description}</span>
            </span>
          </button>
        ))}
      </div>
    );
  },
);

SlashCommandMenu.displayName = "SlashCommandMenu";
export default SlashCommandMenu;