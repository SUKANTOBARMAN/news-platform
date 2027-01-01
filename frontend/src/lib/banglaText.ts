import { convertBijoyToUnicode, hasBengaliUnicode, looksLikeBijoy } from "bijoy2unicode";
import type { Editor } from "@tiptap/react";

const BN = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export const toBengaliDigits = (s: string) => s.replace(/[0-9]/g, (d) => BN[Number(d)]);
export const toEnglishDigits = (s: string) => s.replace(/[০-৯]/g, (d) => String(BN.indexOf(d)));

/** বাংলা লেখার সাধারণ ছোটখাটো সংশোধন — একাধিক ফাঁক, দাঁড়ির আগের ফাঁক, ইংরেজি উদ্ধৃতিচিহ্ন ইত্যাদি */
export function tidy(s: string): string {
  return s
    .replace(/[ \t\u00a0]{2,}/g, " ")           // একাধিক ফাঁক → একটি
    .replace(/\s+([।,;:!?])/g, "$1")            // বিরামচিহ্নের আগের ফাঁক বাদ
    .replace(/([।!?])(?=[^\s"”’)\]।!?])/g, "$1 ") // দাঁড়ির পরে ফাঁক
    .replace(/\.\.\./g, "…")
    .replace(/"([^"\n]+)"/g, "“$1”")            // সোজা "…" → “…”
    .replace(/(^|[\s(])'([^'\n]+)'/g, "$1‘$2’")
    .replace(/ ?- ?/g, (m) => (m === "-" ? "-" : m)); // হাইফেন অক্ষুণ্ণ
}

/** পুরনো Bijoy/SutonnyMJ লেখা কি না (ইংরেজি লেখা ভুল করে বদলানো হয় না) */
export function isBijoyText(s: string): boolean {
  return !hasBengaliUnicode(s) && looksLikeBijoy(s);
}

/** শুধু Bijoy শনাক্ত হলে ইউনিকোডে বদলায়; নইলে যেমন আছে তেমন রাখে */
export function bijoyToUnicodeSafe(s: string): string {
  return isBijoyText(s) ? convertBijoyToUnicode(s) : s;
}

export type TextTool = "bn-digits" | "en-digits" | "tidy" | "bijoy";

const FNS: Record<TextTool, (s: string) => string> = {
  "bn-digits": toBengaliDigits,
  "en-digits": toEnglishDigits,
  tidy,
  bijoy: bijoyToUnicodeSafe,
};

/** সিলেকশনে (না থাকলে পুরো লেখায়) টেক্সট-নোডগুলোতে রূপান্তর চালায়; ফরম্যাটিং (মার্ক) অক্ষুণ্ণ থাকে। কয়টি নোড বদলাল ফেরত দেয়। */
export function applyTextTool(editor: Editor, tool: TextTool): number {
  const fn = FNS[tool];
  const { state } = editor;
  const sel = state.selection;
  const from = sel.empty ? 0 : sel.from;
  const to = sel.empty ? state.doc.content.size : sel.to;
  const edits: { pos: number; size: number; text: string; marks: readonly import("@tiptap/pm/model").Mark[] }[] = [];
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText || !node.text) return;
    // কোড ব্লকের ভেতরে হাত দেওয়া হয় না
    const $pos = state.doc.resolve(pos);
    if ($pos.parent.type.name === "codeBlock") return;
    const start = Math.max(pos, from);
    const end = Math.min(pos + node.nodeSize, to);
    const slice = node.text.slice(start - pos, end - pos);
    const next = fn(slice);
    if (next !== slice) edits.push({ pos: start, size: end - start, text: next, marks: node.marks });
  });
  if (!edits.length) return 0;
  const tr = state.tr;
  for (const e of edits.reverse()) tr.replaceWith(e.pos, e.pos + e.size, state.schema.text(e.text, e.marks));
  editor.view.dispatch(tr);
  return edits.length;
}
