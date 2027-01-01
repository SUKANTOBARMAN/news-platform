/** বাংলা শিরোনামের সরল, ব্যাখ্যাযোগ্য বিশ্লেষণ (কোনো মডেল নয়; নিয়মভিত্তিক)। */
export interface HeadlineTip { level: "good" | "warn" | "bad"; text: string }
export interface HeadlineResult { score: number; chars: number; words: number; tips: HeadlineTip[] }

const CLICKBAIT = ["অবিশ্বাস্য", "শকিং", "চমকে উঠবেন", "যা জানলে", "দেখলে অবাক", "কেউ জানে না", "ভাইরাল", "ফাঁস হলো", "না দেখলে মিস", "আপনি বিশ্বাস করবেন না"];
const VAGUE_START = ["এটি", "এই", "একটি", "কিছু"];
const DIGIT = /[0-9\u09E6-\u09EF]/;

const len = (s: string) => Array.from(s.normalize("NFC")).length;

export function analyzeHeadline(raw: string): HeadlineResult {
  const h = (raw || "").replace(/\s+/g, " ").trim();
  const chars = len(h);
  const words = (h.match(/[\w\u0980-\u09FF]+/g) ?? []).length;
  const tips: HeadlineTip[] = [];
  if (!h) return { score: 0, chars: 0, words: 0, tips: [{ level: "bad", text: "শিরোনাম লিখুন" }] };

  let score = 60;
  if (chars < 20) { score -= 25; tips.push({ level: "bad", text: `খুব ছোট (${chars} অক্ষর) — প্রসঙ্গ বোঝা যায় না` }); }
  else if (chars < 35) { score -= 8; tips.push({ level: "warn", text: `একটু ছোট (${chars} অক্ষর) — ৩৫–৭০ আদর্শ` }); }
  else if (chars <= 70) { score += 18; tips.push({ level: "good", text: `দৈর্ঘ্য ভালো (${chars} অক্ষর)` }); }
  else if (chars <= 90) { score += 2; tips.push({ level: "warn", text: `একটু লম্বা (${chars} অক্ষর) — সার্চ ফলাফলে কাটা পড়তে পারে` }); }
  else { score -= 18; tips.push({ level: "bad", text: `অতি লম্বা (${chars} অক্ষর) — ছোট করুন` }); }

  if (words < 4) { score -= 8; tips.push({ level: "warn", text: "শব্দ খুব কম — কে/কী/কোথায় যোগ করুন" }); }
  else if (words <= 14) score += 6;
  else { score -= 6; tips.push({ level: "warn", text: `শব্দ বেশি (${words}টি) — ১৪-র মধ্যে রাখুন` }); }

  if (DIGIT.test(h)) { score += 8; tips.push({ level: "good", text: "সংখ্যা আছে — নির্দিষ্টতা বাড়ায়" }); }
  else tips.push({ level: "warn", text: "সংখ্যা/তথ্য নেই — সম্ভব হলে নির্দিষ্ট সংখ্যা দিন" });

  const bait = CLICKBAIT.filter((w) => h.includes(w));
  if (bait.length) { score -= 15; tips.push({ level: "bad", text: `ক্লিকবেইট ধাঁচের শব্দ: "${bait[0]}" — বিশ্বাসযোগ্যতা কমায়` }); }
  if (/[!！]{2,}|[?？]{2,}/.test(h) || (h.match(/!/g)?.length ?? 0) > 1) { score -= 8; tips.push({ level: "warn", text: "একাধিক ! বা ? এড়িয়ে চলুন" }); }
  if (h.endsWith("।")) { score -= 2; tips.push({ level: "warn", text: "শিরোনামের শেষে দাঁড়ি সাধারণত দেওয়া হয় না" }); }
  if (VAGUE_START.some((w) => h.startsWith(w + " "))) { score -= 5; tips.push({ level: "warn", text: "অস্পষ্ট শুরু (\"এই/এটি/একটি…\") — মূল বিষয় দিয়ে শুরু করুন" }); }
  if (/[A-Za-z]{4,}/.test(h) && words > 0 && (h.match(/[A-Za-z]/g)?.length ?? 0) > chars * 0.4) { score -= 4; tips.push({ level: "warn", text: "ইংরেজি অংশ বেশি — বাংলায় লিখলে পাঠকের কাছে সহজ" }); }
  if (/\s[,।]|[,।](?=[^\s,।])/.test(h)) { score -= 3; tips.push({ level: "warn", text: "কমা/দাঁড়ির আগে-পরে ফাঁকা ঠিক করুন" }); }
  if (/^[\p{Lu}\s\d]+$/u.test(h) && /[A-Z]/.test(h)) { score -= 5; tips.push({ level: "warn", text: "সব বড় হাতের অক্ষর" }); }

  return { score: Math.max(0, Math.min(100, Math.round(score))), chars, words, tips };
}

export const scoreLabel = (s: number) => (s >= 75 ? "ভালো" : s >= 50 ? "মোটামুটি" : "দুর্বল");
