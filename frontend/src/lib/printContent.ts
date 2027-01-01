type N = { type?: string; text?: string; marks?: { type: string; attrs?: unknown }[]; content?: N[] };
const INTERNAL = new Set(["editorialComment", "factCheck", "suggestionAdd"]);

/** প্রিন্ট/এক্সপোর্টের জন্য চূড়ান্ত রূপ: সাজেশনে "বাদ" অংশ বাদ, "যোগ" গৃহীত; অভ্যন্তরীণ মার্ক (নোট/ফ্যাক্ট-চেক) সরানো */
export function finalContent(node: unknown): unknown {
  const walk = (n: N): N | null => {
    if (n.type === "text") {
      if (n.marks?.some((m) => m.type === "suggestionDelete")) return null;
      const marks = n.marks?.filter((m) => !INTERNAL.has(m.type));
      const out: N = { ...n };
      if (marks && marks.length) out.marks = marks; else delete out.marks;
      return out;
    }
    if (!n.content) return n;
    return { ...n, content: n.content.map(walk).filter((x): x is N => x !== null) };
  };
  return node && typeof node === "object" ? walk(node as N) : node;
}
