/** কাঁচা ব্যাকএন্ড কী → পাঠকের/অ্যাডমিনের জন্য বাংলা লেবেল */
export const FEATURE_LABELS: Record<string, string> = {
  unlimited_articles: "আনলিমিটেড আর্টিকেল",
  no_ads: "বিজ্ঞাপনমুক্ত",
  ad_free: "বিজ্ঞাপনমুক্ত",
  podcast_access: "পডকাস্ট",
  epaper_access: "ই-পেপার",
  premium_content: "প্রিমিয়াম কনটেন্ট",
  newsletter: "বিশেষ নিউজলেটার",
  audio_articles: "অডিও আর্টিকেল",
  early_access: "আগাম অ্যাক্সেস",
};

export const CYCLE_LABELS: Record<string, string> = {
  monthly: "মাসিক",
  quarterly: "ত্রৈমাসিক",
  annual: "বার্ষিক",
  lifetime: "লাইফটাইম",
};

export const CONDITION_LABELS: Record<string, string> = {
  locale: "লোকেল",
  category_id: "ক্যাটাগরি ID",
};

export const featureLabel = (k: string) => FEATURE_LABELS[k] ?? k.replace(/_/g, " ");
export const cycleLabel = (k: string) => CYCLE_LABELS[k] ?? k;

/** {locale:"bn"} → "লোকেল = bn" */
export function describeCondition(logic: Record<string, unknown>): string {
  const parts = Object.entries(logic ?? {}).map(([k, v]) => `${CONDITION_LABELS[k] ?? k} = ${String(v)}`);
  return parts.length ? parts.join(", ") : "সবার জন্য";
}
