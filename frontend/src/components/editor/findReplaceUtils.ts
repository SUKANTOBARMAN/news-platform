import type { Editor } from "@tiptap/react";

export interface TextMatch {
  from: number;
  to: number;
}

/**
 * সততার নোট: এটা প্রতিটা টেক্সট-নোডের ভেতরে আলাদাভাবে খোঁজে (node.isText),
 * নোডের সীমানা পেরিয়ে (যেমন অর্ধেক bold অর্ধেক normal টেক্সট) মিল খুঁজবে না।
 * এটা একটা ইচ্ছাকৃত সরলীকরণ -- Google Docs-স্টাইল পূর্ণ cross-mark সার্চ
 * অনেক বেশি জটিল (পুরো doc-কে flatten করে position-mapping রাখতে হয়)।
 * বাস্তবে বেশিরভাগ সার্চই একটা ফরম্যাটিং রানের ভেতরে থাকে, তাই এটা যথেষ্ট।
 */
export function findMatches(editor: Editor, query: string): TextMatch[] {
  if (!query) return [];
  const matches: TextMatch[] = [];
  const lowerQuery = query.toLowerCase();

  editor.state.doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    const lowerText = node.text.toLowerCase();
    let index = lowerText.indexOf(lowerQuery);
    while (index !== -1) {
      matches.push({ from: pos + index, to: pos + index + query.length });
      index = lowerText.indexOf(lowerQuery, index + 1);
    }
  });

  return matches;
}

export function selectMatch(editor: Editor, match: TextMatch) {
  editor.chain().setTextSelection({ from: match.from, to: match.to }).scrollIntoView().run();
}

export function replaceMatch(editor: Editor, match: TextMatch, replacement: string) {
  editor.chain().focus().deleteRange({ from: match.from, to: match.to }).insertContentAt(match.from, replacement).run();
}