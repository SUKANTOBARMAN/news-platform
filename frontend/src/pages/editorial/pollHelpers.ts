/** প্রিভিউয়ের জন্য নমুনা শতাংশ (আসল ভোট নয়) */
export function usePollsPlaceholder(options: string[]) {
  const shown = options.map((o, i) => ({ text: o.trim() || `অপশন ${(i + 1).toLocaleString("bn-BD")}` }));
  const weights = shown.map((_, i) => shown.length - i);
  const total = weights.reduce((a, b) => a + b, 0);
  return shown.map((s, i) => ({ ...s, pct: Math.round((weights[i] / total) * 100) }));
}
