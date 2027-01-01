import { Mark, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";

export type FactStatus = "pending" | "verified" | "disputed";

/**
 * ফ্যাক্ট-চেক চিহ্ন: কোনো দাবির পাশে "যাচাই করুন"। শুধু নিউজরুমের ভেতরে (পাঠকের কাছে যায় না;
 * সার্ভার পাবলিক রেসপন্স থেকে সরিয়ে দেয়)। বাকি/বিতর্কিত থাকলে প্রকাশ আটকে যায়।
 */
export const FactCheckMark = Mark.create({
  name: "factCheck",
  inclusive: false,
  addAttributes() {
    return {
      key: { default: "" },
      status: { default: "pending" },
      note: { default: "" },
      by: { default: "" },
      at: { default: "" },
    };
  },
  parseHTML: () => [{ tag: "span[data-factcheck]" }],
  renderHTML({ HTMLAttributes, mark }) {
    const st = (mark.attrs.status as FactStatus) || "pending";
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-factcheck": mark.attrs.key || "x",
        class: `fc-mark fc-${st}`,
        title: `${st === "verified" ? "যাচাইকৃত" : st === "disputed" ? "বিতর্কিত" : "যাচাই করুন"}${mark.attrs.note ? ` — ${mark.attrs.note}` : ""}`,
      }),
      0,
    ];
  },
});

export interface FactItem { key: string; from: number; to: number; text: string; status: FactStatus; note: string; by: string }

export function collectFactChecks(doc: PMNode): FactItem[] {
  const map = new Map<string, FactItem>();
  doc.descendants((node, pos) => {
    if (!node.isText) return;
    const m = node.marks.find((x) => x.type.name === "factCheck");
    if (!m) return;
    const key = (m.attrs.key as string) || `p${pos}`;
    const cur = map.get(key);
    if (cur) {
      cur.to = pos + node.nodeSize;
      cur.text += node.text ?? "";
    } else {
      map.set(key, { key, from: pos, to: pos + node.nodeSize, text: node.text ?? "", status: (m.attrs.status as FactStatus) || "pending", note: m.attrs.note ?? "", by: m.attrs.by ?? "" });
    }
  });
  return [...map.values()];
}
