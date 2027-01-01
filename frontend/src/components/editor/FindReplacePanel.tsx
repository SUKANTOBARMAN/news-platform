import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/react";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";

import { findMatches, replaceMatch, selectMatch, type TextMatch } from "@/components/editor/findReplaceUtils";

interface FindReplacePanelProps {
  editor: Editor;
  onClose: () => void;
}

export default function FindReplacePanel({ editor, onClose }: FindReplacePanelProps) {
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [matches, setMatches] = useState<TextMatch[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const found = findMatches(editor, query);
    setMatches(found);
    setCurrentIndex(0);
    if (found.length > 0) selectMatch(editor, found[0]);
  }, [query, editor]);

  function goToMatch(index: number) {
    if (matches.length === 0) return;
    const wrapped = ((index % matches.length) + matches.length) % matches.length;
    setCurrentIndex(wrapped);
    selectMatch(editor, matches[wrapped]);
  }

  function handleReplaceOne() {
    if (matches.length === 0) return;
    const match = matches[currentIndex];
    replaceMatch(editor, match, replacement);
    // replace-এর পর position shift হয়ে যায়, তাই re-search করে refresh করা হচ্ছে
    setTimeout(() => {
      const found = findMatches(editor, query);
      setMatches(found);
      const nextIndex = Math.min(currentIndex, Math.max(0, found.length - 1));
      setCurrentIndex(nextIndex);
      if (found[nextIndex]) selectMatch(editor, found[nextIndex]);
    }, 0);
  }

  function handleReplaceAll() {
    if (matches.length === 0) return;
    // পেছন থেকে সামনে replace করা হচ্ছে, যাতে আগের match-গুলোর position
    // পরের replace দিয়ে নষ্ট না হয়
    const reversed = [...matches].reverse();
    for (const match of reversed) {
      replaceMatch(editor, match, replacement);
    }
    setTimeout(() => {
      setMatches([]);
      setCurrentIndex(0);
    }, 0);
  }

  return (
    <div className="find-replace-panel">
      <div className="find-replace-row">
        <Search size={14} />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="খুঁজো..."
          className="find-replace-input"
        />
        <span className="find-replace-count">
          {matches.length > 0 ? `${currentIndex + 1}/${matches.length}` : "0/0"}
        </span>
        <button type="button" className="icon-btn" onClick={() => goToMatch(currentIndex - 1)} title="আগেরটা">
          <ChevronUp size={14} />
        </button>
        <button type="button" className="icon-btn" onClick={() => goToMatch(currentIndex + 1)} title="পরেরটা">
          <ChevronDown size={14} />
        </button>
        <button type="button" className="icon-btn" onClick={onClose} title="বন্ধ করো">
          <X size={14} />
        </button>
      </div>

      <div className="find-replace-row">
        <input
          value={replacement}
          onChange={(e) => setReplacement(e.target.value)}
          placeholder="বদলে দাও..."
          className="find-replace-input"
        />
        <button type="button" className="btn-secondary find-replace-btn" onClick={handleReplaceOne} disabled={matches.length === 0}>
          বদলাও
        </button>
        <button type="button" className="btn-secondary find-replace-btn" onClick={handleReplaceAll} disabled={matches.length === 0}>
          সব বদলাও
        </button>
      </div>
    </div>
  );
}