/**
 * ছোট, পুনর্ব্যবহারযোগ্য হেল্পার ফাংশন।
 */
export function formatDate(iso: string | null | undefined): string {
  if (!iso || Number.isNaN(new Date(iso).getTime())) return "—";
  return new Date(iso).toLocaleDateString("bn-BD", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso || Number.isNaN(new Date(iso).getTime())) return "—";
  return new Date(iso).toLocaleString("bn-BD", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function truncate(text: string, maxLength: number): string {
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
}

export function formatPrice(amount: number, currency = "BDT"): string {
  return `৳${amount.toLocaleString("bn-BD")} ${currency === "BDT" ? "" : currency}`.trim();
}


/**
 * backend-এর file_path (যেমন "uploads/abc123.png") থেকে ব্রাউজারে দেখানোর
 * জন্য পূর্ণ URL বানায় -- vite.config.ts-এর /uploads প্রক্সি দিয়ে কাজ করে।
 */
export function getMediaUrl(filePath: string): string {
  return `/${filePath}`;
}

/**
 * rich_content (Tiptap JSON tree) থেকে টেক্সট এক্সট্র্যাক্ট করে শব্দ গুনে
 * আনুমানিক পড়ার সময় বের করে -- backend-এ এখনো reading_time_minutes
 * auto-calculate হয় না, তাই ফ্রন্টএন্ডে এস্টিমেট করা হচ্ছে।
 */
export function estimateReadingMinutes(richContent: unknown): number {
  if (!richContent) return 1;
  const text = extractTextFromNode(richContent);
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function extractTextFromNode(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const n = node as { text?: string; content?: unknown[] };
  let text = n.text ? `${n.text} ` : "";
  if (Array.isArray(n.content)) {
    for (const child of n.content) {
      text += extractTextFromNode(child);
    }
  }
  return text;
}


export function richContentToPlainText(richContent: unknown): string {
  return extractTextFromNode(richContent).trim();
}


/** backend timezone ছাড়া UTC সময় পাঠায়; suffix না থাকলে ব্রাউজার ভুল করে লোকাল ধরে, তাই "Z" বসানো হয় */
function parseServerDate(iso: string): Date {
  const hasTimezone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(iso);
  return new Date(hasTimezone ? iso : `${iso}Z`);
}

export function timeAgo(iso: string): string {
  const minutes = Math.floor((Date.now() - parseServerDate(iso).getTime()) / 60000);
  const bn = (n: number) => n.toLocaleString("bn-BD");
  if (minutes < 1) return "এইমাত্র";
  if (minutes < 60) return `${bn(minutes)} মিনিট আগে`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${bn(hours)} ঘণ্টা আগে`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${bn(days)} দিন আগে`;
  return formatDate(iso);
}