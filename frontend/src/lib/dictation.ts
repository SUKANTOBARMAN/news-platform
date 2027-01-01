/** ডিক্টেশনের বাংলা ভয়েস-কমান্ড: বললে চিহ্ন/নতুন অনুচ্ছেদ বসে */
export type DictPiece = { text: string } | { newline: true };

const COMMANDS: [RegExp, string | "NL"][] = [
  [/(নতুন অনুচ্ছেদ|নতুন লাইন|পরের অনুচ্ছেদ)/g, "NL"],
  [/(প্রশ্নবোধক চিহ্ন|প্রশ্ন চিহ্ন)/g, "?"],
  [/(বিস্ময়সূচক চিহ্ন|বিস্ময় চিহ্ন)/g, "!"],
  [/(দাঁড়ি|দাড়ি|পূর্ণচ্ছেদ|পূর্ণ বিরতি)/g, "।"],
  [/(সেমিকোলন)/g, ";"],
  [/(কোলন)/g, ":"],
  [/(হাইফেন|ড্যাশ)/g, "-"],
  [/(কমা)/g, ","],
];

/** চূড়ান্ত বাক্যাংশ → টুকরো তালিকা (টেক্সট ও নতুন-লাইন) */
export function parseDictation(raw: string): DictPiece[] {
  let s = ` ${raw.trim()} `;
  for (const [re, rep] of COMMANDS) s = s.replace(re, rep === "NL" ? " \n " : ` ${rep} `);
  const out: DictPiece[] = [];
  s.split("\n").forEach((line, i) => {
    if (i > 0) out.push({ newline: true });
    const t = line
      .replace(/\s+([।,;:?!-])/g, "$1") // চিহ্নের আগে ফাঁকা নয়
      .replace(/-\s+/g, "-")
      .replace(/\s+/g, " ")
      .trim();
    if (t) out.push({ text: t });
  });
  return out;
}

export const hasSpeechApi = (): boolean =>
  typeof window !== "undefined" && Boolean((window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition);
