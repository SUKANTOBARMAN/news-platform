/** লাইভ A/B শিরোনাম (পাঠকের দিক): বিকল্প বাছা, মনে রাখা, দেখা/ক্লিক গণনা (ব্যাচে)। */
export interface HeadlineTest { id: number; variants: { key: string; text: string }[] }

type Ev = { experiment_id: number; variant: string; type: "view" | "click" };
const API = "/api/v1/public/headline-tests/events";
let queue: Ev[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function safeGet(s: Storage, k: string) { try { return s.getItem(k); } catch { return null; } }
function safeSet(s: Storage, k: string, v: string) { try { s.setItem(k, v); } catch { /* ব্যক্তিগত মোডে চলবে */ } }

/** এই ব্রাউজারে একই পরীক্ষায় সবসময় একই বিকল্প (পাঠক বিভ্রান্ত হবে না)। */
export function pickVariant(t: HeadlineTest): { key: string; text: string } {
  const k = `hlt:${t.id}`;
  const saved = safeGet(localStorage, k);
  const found = t.variants.find((v) => v.key === saved);
  if (found) return found;
  const v = t.variants[Math.floor(Math.random() * t.variants.length)];
  safeSet(localStorage, k, v.key);
  return v;
}

function flush(useBeacon = false) {
  timer = null;
  if (!queue.length) return;
  const body = JSON.stringify({ events: queue.slice(0, 60) });
  queue = queue.slice(60);
  if (useBeacon && navigator.sendBeacon) navigator.sendBeacon(API, new Blob([body], { type: "application/json" }));
  else void fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => undefined);
  if (queue.length) timer = setTimeout(() => flush(), 500);
}

if (typeof window !== "undefined") window.addEventListener("pagehide", () => flush(true));

/** type=view: এক ব্রাউজার-সেশনে একবারই; click: প্রতিবার (সার্ভার ক্লিক ≤ দেখা নিশ্চিত করে)। */
export function track(t: HeadlineTest, key: string, type: "view" | "click") {
  if (type === "view") {
    const k = `hltv:${t.id}`;
    if (safeGet(sessionStorage, k)) return;
    safeSet(sessionStorage, k, "1");
  }
  queue.push({ experiment_id: t.id, variant: key, type });
  if (!timer) timer = setTimeout(() => flush(), type === "click" ? 0 : 2500);
  if (type === "click") flush(true);
}
