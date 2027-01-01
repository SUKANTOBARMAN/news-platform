/** অটোসেভের ফলাফল শ্রেণিবদ্ধ করতে */
export class SaveConflictError extends Error {
  constructor(public currentVersion: number, message = "এই লেখা অন্য কোথাও বদলে গেছে") {
    super(message);
  }
}
/** পুনরায় চেষ্টা করে লাভ নেই (লক, অনুমতি, অবৈধ কনটেন্ট ইত্যাদি) — বার্তা সরাসরি দেখানো হয় */
export class SaveBlockedError extends Error {}

export function classifySaveError(e: unknown): Error {
  const r = (e as { response?: { status?: number; data?: { detail?: unknown }; headers?: Record<string, string> } })?.response;
  if (!r) return e instanceof Error ? e : new Error("সংযোগ নেই");
  const detail = typeof r.data?.detail === "string" ? r.data.detail : "সংরক্ষণ করা যায়নি";
  const cur = r.headers?.["x-current-version"];
  if (r.status === 409 && cur !== undefined) return new SaveConflictError(Number(cur), detail);
  if (r.status && r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429) return new SaveBlockedError(detail);
  return new Error(detail);
}
