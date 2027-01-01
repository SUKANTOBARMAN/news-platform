import { apiClient } from "@/api/client";

/** বাংলা বানান-পরীক্ষা (Hunspell bn_BD, GPL-2.0 ডেটা `/dict/` থেকে অলসভাবে লোড হয়; ওয়েব-ওয়ার্কারে চলে) */
export const BN_WORD = /[\u0980-\u09FF\u200c\u200d]+/g;

type Status = "off" | "loading" | "ready" | "error";
type Pending = Map<number, (v: unknown) => void>;

class SpellEngine {
  status: Status = "off";
  private worker: Worker | null = null;
  private seq = 0;
  private pending: Pending = new Map();
  private cache = new Map<string, boolean>(); // শব্দ → শুদ্ধ?
  private listeners = new Set<() => void>();
  private readyPromise: Promise<void> | null = null;
  custom = new Map<string, number>(); // ব্যতিক্রম শব্দ → id

  onChange(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private emit() { this.listeners.forEach((f) => f()); }
  private setStatus(s: Status) { this.status = s; this.emit(); }

  isKnownBad(w: string): boolean { return this.cache.get(w) === false; }
  isChecked(w: string): boolean { return this.cache.has(w); }

  async start(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    this.setStatus("loading");
    this.readyPromise = (async () => {
      try {
        const { data } = await apiClient.get<{ id: number; word: string }[]>("/editorial/spelling/words").catch(() => ({ data: [] as { id: number; word: string }[] }));
        data.forEach((x) => this.custom.set(x.word, x.id));
        this.worker = new Worker(new URL("../workers/spell.worker.ts", import.meta.url), { type: "module" });
        await new Promise<void>((resolve, reject) => {
          this.worker!.onmessage = (e: MessageEvent) => {
            const m = e.data;
            if (m.type === "ready") resolve();
            else if (m.type === "error") reject(new Error(m.message));
            else if (m.id !== undefined) { this.pending.get(m.id)?.(m); this.pending.delete(m.id); }
          };
          this.worker!.onerror = () => reject(new Error("worker"));
          this.worker!.postMessage({ type: "init", base: import.meta.env.BASE_URL + "dict/", words: [...this.custom.keys()] });
        });
        this.worker.onmessage = (e: MessageEvent) => {
          const m = e.data;
          if (m.id !== undefined) { this.pending.get(m.id)?.(m); this.pending.delete(m.id); }
        };
        this.setStatus("ready");
      } catch (err) {
        this.readyPromise = null;
        this.worker?.terminate(); this.worker = null;
        this.setStatus("error");
        throw err;
      }
    })();
    return this.readyPromise;
  }

  private call<T>(msg: Record<string, unknown>): Promise<T> {
    return new Promise((resolve) => {
      const id = ++this.seq;
      this.pending.set(id, (v) => resolve(v as T));
      this.worker!.postMessage({ ...msg, id });
    });
  }

  /** নতুন শব্দগুলো যাচাই করে ক্যাশে রাখে */
  async check(words: string[]): Promise<void> {
    if (this.status !== "ready") return;
    const fresh = [...new Set(words)].filter((w) => !this.cache.has(w));
    if (!fresh.length) return;
    for (let i = 0; i < fresh.length; i += 500) {
      const chunk = fresh.slice(i, i + 500);
      const r = await this.call<{ bad: string[] }>({ type: "check", words: chunk });
      const bad = new Set(r.bad);
      chunk.forEach((w) => this.cache.set(w, !bad.has(w)));
    }
  }

  async suggest(word: string): Promise<string[]> {
    if (this.status !== "ready") return [];
    return (await this.call<{ items: string[] }>({ type: "suggest", word })).items;
  }

  async addCustom(word: string): Promise<void> {
    const { data } = await apiClient.post<{ id: number; word: string }>("/editorial/spelling/words", { word });
    this.custom.set(data.word, data.id);
    this.worker?.postMessage({ type: "add", word: data.word });
    this.cache.set(data.word, true);
    this.emit();
  }

  ignore(word: string) { this.cache.set(word, true); this.emit(); }
}

export const spell = new SpellEngine();

/** পরীক্ষাযোগ্য শব্দ কিনা (সংখ্যা/একক অক্ষর বাদ) */
export function checkable(w: string): boolean {
  return Array.from(w.replace(/[\u200c\u200d]/g, "")).length >= 2 && !/[\u09E6-\u09EF]/.test(w);
}
