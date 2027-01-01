/// <reference lib="webworker" />
import nspell from "nspell";

type Spell = { correct(w: string): boolean; suggest(w: string): string[]; add(w: string): unknown };
let sp: Spell | null = null;
const ZW = /[\u200c\u200d]/g;

function ok(w: string): boolean {
  if (!sp) return true;
  if (sp.correct(w)) return true;
  const stripped = w.replace(ZW, "");
  return stripped !== w && sp.correct(stripped);
}

self.onmessage = async (e: MessageEvent) => {
  const m = e.data;
  try {
    if (m.type === "init") {
      const [aff, dic] = await Promise.all([
        fetch(`${m.base}bn_BD.aff`).then((r) => { if (!r.ok) throw new Error("aff"); return r.text(); }),
        fetch(`${m.base}bn_BD.dic`).then((r) => { if (!r.ok) throw new Error("dic"); return r.text(); }),
      ]);
      sp = nspell(aff, dic) as unknown as Spell;
      for (const w of (m.words as string[]) ?? []) sp.add(w);
      postMessage({ type: "ready" });
    } else if (m.type === "check") {
      postMessage({ type: "checked", id: m.id, bad: (m.words as string[]).filter((w) => !ok(w)) });
    } else if (m.type === "suggest") {
      postMessage({ type: "suggested", id: m.id, items: sp ? sp.suggest(m.word).slice(0, 6) : [] });
    } else if (m.type === "add") {
      sp?.add(m.word);
    }
  } catch (err) {
    postMessage({ type: "error", message: String(err) });
  }
};
