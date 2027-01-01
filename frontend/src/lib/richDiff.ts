import { diffLines, diffWords } from "diff";

type N = { type?: string; text?: string; attrs?: Record<string, unknown>; content?: N[] };

function inline(n: N): string {
  if (n.type === "text") return n.text ?? "";
  if (n.type === "hardBreak") return " ";
  return (n.content ?? []).map(inline).join("");
}

/** rich_content → অনুচ্ছেদ-ভিত্তিক লাইন তালিকা (কাঠামোগত ব্লকও পাঠযোগ্য রূপে) */
export function richToBlocks(doc: unknown): string[] {
  const out: string[] = [];
  const walk = (n: N, prefix = "") => {
    switch (n.type) {
      case "paragraph": { const t = inline(n).trim(); if (t) out.push(prefix + t); return; }
      case "heading": out.push(`${"#".repeat(Number(n.attrs?.level ?? 2))} ${inline(n).trim()}`); return;
      case "articleImage": out.push(`[ছবি: ${String(n.attrs?.caption || n.attrs?.alt || n.attrs?.src || "")}]`); return;
      case "imageGallery": out.push(`[গ্যালারি: ${(n.attrs?.images as unknown[] | undefined)?.length ?? 0}টি ছবি]`); return;
      case "relatedCard": out.push(`[এটাও পড়ুন: ${String(n.attrs?.headline ?? "")}]`); return;
      case "youtube": out.push(`[ভিডিও: ${String(n.attrs?.src ?? "")}]`); return;
      case "socialEmbed": case "audioEmbed": out.push(`[এম্বেড: ${String(n.attrs?.url ?? "")}]`); return;
      case "pullQuote": out.push(`❝ ${inline(n).trim()}`); return;
      case "citation": out.push(`† ${String(n.attrs?.text ?? "")}`); return;
      case "listItem": { const t = (n.content ?? []).map((c) => inline(c)).join(" ").trim(); if (t) out.push(`• ${t}`); return; }
      case "blockquote": (n.content ?? []).forEach((c) => walk(c, "› ")); return;
      case "codeBlock": out.push(inline(n)); return;
      default: (n.content ?? []).forEach((c) => walk(c, prefix));
    }
  };
  if (doc && typeof doc === "object") walk(doc as N);
  return out;
}

export type DiffRow =
  | { kind: "same"; text: string }
  | { kind: "added"; text: string }
  | { kind: "removed"; text: string }
  | { kind: "changed"; parts: { value: string; added?: boolean; removed?: boolean }[] }
  | { kind: "skip"; count: number };

export interface BlockDiff { rows: DiffRow[]; added: number; removed: number; changed: number }

const words = (s: string) => (s.match(/[\w\u0980-\u09FF]+/g) ?? []).length;

/** অনুচ্ছেদ-স্তরের তুলনা; পাশাপাশি বদলানো অনুচ্ছেদে শব্দ-স্তরের পার্থক্য; অপরিবর্তিত লম্বা অংশ গুটানো */
export function diffBlocks(a: string[], b: string[], context = 1): BlockDiff {
  const parts = diffLines(a.join("\n") + "\n", b.join("\n") + "\n");
  const raw: DiffRow[] = [];
  let added = 0, removed = 0, changed = 0;
  const lines = (v: string) => v.split("\n").filter((x, i, arr) => !(i === arr.length - 1 && x === ""));
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.removed && parts[i + 1]?.added) {
      const rm = lines(p.value), ad = lines(parts[i + 1].value);
      const k = Math.min(rm.length, ad.length);
      for (let j = 0; j < k; j++) { raw.push({ kind: "changed", parts: diffWords(rm[j], ad[j]) }); changed++; }
      rm.slice(k).forEach((t) => { raw.push({ kind: "removed", text: t }); removed += words(t); });
      ad.slice(k).forEach((t) => { raw.push({ kind: "added", text: t }); added += words(t); });
      i++;
    } else if (p.removed) lines(p.value).forEach((t) => { raw.push({ kind: "removed", text: t }); removed += words(t); });
    else if (p.added) lines(p.value).forEach((t) => { raw.push({ kind: "added", text: t }); added += words(t); });
    else lines(p.value).forEach((t) => raw.push({ kind: "same", text: t }));
  }
  // শব্দ-গণনা: changed অংশের যোগ/বাদ
  for (const r of raw) if (r.kind === "changed") for (const x of r.parts) { if (x.added) added += words(x.value); if (x.removed) removed += words(x.value); }
  // অপরিবর্তিত অংশ গুটানো
  const rows: DiffRow[] = [];
  for (let i = 0; i < raw.length; i++) {
    if (raw[i].kind !== "same") { rows.push(raw[i]); continue; }
    let j = i; while (j < raw.length && raw[j].kind === "same") j++;
    const run = j - i, head = i === 0 ? 0 : context, tail = j === raw.length ? 0 : context;
    if (run > head + tail + 1) {
      raw.slice(i, i + head).forEach((r) => rows.push(r));
      rows.push({ kind: "skip", count: run - head - tail });
      raw.slice(j - tail, j).forEach((r) => rows.push(r));
    } else raw.slice(i, j).forEach((r) => rows.push(r));
    i = j - 1;
  }
  return { rows, added, removed, changed };
}
