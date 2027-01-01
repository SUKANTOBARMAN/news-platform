import type { Editor } from "@tiptap/react";

import { isBijoyText } from "@/lib/banglaText";

export interface ProofIssue {
  from: number;
  to: number;
  kind: "punct" | "typo" | "repeat" | "bijoy" | "style";
  message: string;
  /** স্বয়ংক্রিয় সংশোধন (না থাকলে শুধু চিহ্নিত) */
  fix?: string;
}

/** সাধারণ বানান-ভুল (শুধু নিশ্চিত ভুলগুলো)। পূর্ণ অভিধান-পরীক্ষা নয়। */
export const COMMON_TYPOS: Record<string, string> = {
  দূর্নীতি: "দুর্নীতি", দূর্ঘটনা: "দুর্ঘটনা", দূর্বল: "দুর্বল", দূর্গা: "দুর্গা", দূর্ভিক্ষ: "দুর্ভিক্ষ",
  সমীচিন: "সমীচীন", উজ্জল: "উজ্জ্বল", ধরণ: "ধরন", কেন্দ্রিয়: "কেন্দ্রীয়", পরিস্কার: "পরিষ্কার",
  সন্মান: "সম্মান", সন্মেলন: "সম্মেলন", সন্মুখ: "সম্মুখ", স্বরস্বতী: "সরস্বতী", ইদানিং: "ইদানীং",
  মুমুর্ষু: "মুমূর্ষু", প্রতিযোগীতা: "প্রতিযোগিতা", শ্রদ্ধাঞ্জলী: "শ্রদ্ধাঞ্জলি", ব্যাতীত: "ব্যতীত",
  ব্যাবহার: "ব্যবহার", আশির্বাদ: "আশীর্বাদ", অত্যাধিক: "অত্যধিক", সমস্যাবলী: "সমস্যাবলি", ষড়যন্ত্র: "ষড়যন্ত্র",
  নিশংস: "নৃশংস", নৃসংশ: "নৃশংস", মন্ত্রীসভা: "মন্ত্রিসভা", মন্ত্রীপরিষদ: "মন্ত্রিপরিষদ",
  সহযোগীতা: "সহযোগিতা", প্রতিযোগীরা: "প্রতিযোগীরা", পূর্বাভাষ: "পূর্বাভাস", আবহমানকাল: "আবহমান কাল",
};

const WORD = /[\u0980-\u09FF]+/g;
const BN_CHAR = "\\u0980-\\u09FF";

/** ডকুমেন্টের প্রতিটি টেক্সট-ব্লক ঘুরে যতিচিহ্ন, সাধারণ বানান-ভুল ও পুনরাবৃত্ত শব্দ চিহ্নিত করে */
export function proofread(editor: Editor): ProofIssue[] {
  const issues: ProofIssue[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (!node.isTextblock || node.type.name === "codeBlock") return;
    const base = pos + 1;
    // কেবল টেক্সট-নোড জুড়ে অফসেট ঠিক রাখতে ইনলাইন নন-টেক্সট নোডকে এক অক্ষরের প্লেসহোল্ডার ধরা হয়
    const text = node.textBetween(0, node.content.size, undefined, "\uFFFC");
    if (!text.trim()) return;
    const push = (i: number, len: number, kind: ProofIssue["kind"], message: string, fix?: string) =>
      issues.push({ from: base + i, to: base + i + len, kind, message, fix });

    if (isBijoyText(text)) push(0, text.length, "bijoy", "পুরনো Bijoy ফন্টের লেখা মনে হচ্ছে — ইউনিকোডে রূপান্তর করুন");

    for (const m of text.matchAll(/ {2,}/g)) push(m.index!, m[0].length, "punct", "একাধিক ফাঁকা", " ");
    for (const m of text.matchAll(/ +([।,;:!?])/g)) push(m.index!, m[0].length, "punct", `‘${m[1]}’-এর আগে ফাঁকা থাকবে না`, m[1]);
    for (const m of text.matchAll(new RegExp(`([${BN_CHAR}])\\.(?=\\s|$)`, "g")))
      push(m.index! + 1, 1, "punct", "বাংলা বাক্যের শেষে ‘।’ হবে, ‘.’ নয়", "।");
    for (const m of text.matchAll(/([।!?])(?=[\u0980-\u09FFA-Za-z0-9])/g)) push(m.index! + 1, 0, "punct", `‘${m[1]}’-এর পরে ফাঁকা দিন`, " ");
    for (const m of text.matchAll(/,(?=[^\s\d\uFFFC])/g)) push(m.index!, 1, "punct", "কমার পরে ফাঁকা দিন", ", ");
    for (const m of text.matchAll(/[।]{2,}/g)) push(m.index!, m[0].length, "punct", "একাধিক দাঁড়ি", "।");
    for (const m of text.matchAll(/"/g)) push(m.index!, 1, "style", "সোজা উদ্ধৃতিচিহ্ন — “ ” ব্যবহার করুন (‘লেখা পরিষ্কার’ টুল ঠিক করে দেবে)");

    let prev: { w: string; i: number } | null = null;
    for (const m of text.matchAll(WORD)) {
      const w = m[0];
      const fixed = COMMON_TYPOS[w];
      if (fixed && fixed !== w) push(m.index!, w.length, "typo", `সম্ভাব্য বানান-ভুল: ${w} → ${fixed}`, fixed);
      if (prev && prev.w === w && w.length > 2 && /^\s$/.test(text.slice(prev.i + w.length, m.index!))) {
        push(m.index!, w.length, "repeat", `শব্দ দুবার: ${w}`, "");
      }
      prev = { w, i: m.index! };
    }
  });
  return issues.sort((a, b) => a.from - b.from);
}

/** একটি সমস্যা ঠিক করে (fix থাকলে) */
export function applyFix(editor: Editor, issue: ProofIssue) {
  if (issue.kind === "bijoy") return;
  if (issue.fix === undefined) return;
  editor.chain().focus().insertContentAt({ from: issue.from, to: issue.to }, issue.fix, { updateSelection: false }).run();
}
