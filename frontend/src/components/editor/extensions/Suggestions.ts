import { Extension, Mark, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";

/**
 * ট্র্যাক-চেঞ্জেস (সাজেশন মোড): চালু থাকলে যা লেখা হয় তা "প্রস্তাবিত যোগ" (সবুজ), আর যা মোছা হয় তা মোছা না হয়ে
 * "প্রস্তাবিত বাদ" (লাল কাটা দাগ) হিসেবে চিহ্নিত হয়। পরে লেখক/এডিটর প্রতিটি গ্রহণ বা বাতিল করেন।
 * সীমা: Enter/অনুচ্ছেদ ভাঙা-জোড়া ও ছবি/টেবিলের কাঠামো-বদল ট্র্যাক হয় না।
 */

const attrs = () => ({
  authorId: { default: null },
  authorName: { default: "" },
  at: { default: "" },
});

export const SuggestionAdd = Mark.create({
  name: "suggestionAdd",
  inclusive: true,
  excludes: "suggestionDelete",
  addAttributes: attrs,
  parseHTML: () => [{ tag: "ins[data-suggestion]" }],
  renderHTML: ({ HTMLAttributes, mark }) => [
    "ins",
    mergeAttributes(HTMLAttributes, { "data-suggestion": "add", class: "sg-add", title: `${mark.attrs.authorName || "কেউ"} যোগ করার প্রস্তাব দিয়েছেন` }),
    0,
  ],
});

export const SuggestionDelete = Mark.create({
  name: "suggestionDelete",
  inclusive: false,
  addAttributes: attrs,
  parseHTML: () => [{ tag: "del[data-suggestion]" }],
  renderHTML: ({ HTMLAttributes, mark }) => [
    "del",
    mergeAttributes(HTMLAttributes, { "data-suggestion": "delete", class: "sg-del", title: `${mark.attrs.authorName || "কেউ"} বাদ দেওয়ার প্রস্তাব দিয়েছেন` }),
    0,
  ],
});

export interface SuggestionItem {
  kind: "add" | "delete";
  from: number;
  to: number;
  text: string;
  authorId: number | null;
  authorName: string;
}

/** পরপর একই ধরনের ও একই লেখকের প্রস্তাবগুলো এক করে তালিকা বানায় */
export function collectSuggestions(doc: PMNode): SuggestionItem[] {
  const out: SuggestionItem[] = [];
  doc.descendants((node, pos) => {
    if (!node.isText) return;
    const m = node.marks.find((x) => x.type.name === "suggestionAdd" || x.type.name === "suggestionDelete");
    if (!m) return;
    const kind = m.type.name === "suggestionAdd" ? "add" : "delete";
    const last = out[out.length - 1];
    if (last && last.kind === kind && last.to === pos && last.authorId === (m.attrs.authorId ?? null)) {
      last.to = pos + node.nodeSize;
      last.text += node.text ?? "";
    } else {
      out.push({ kind, from: pos, to: pos + node.nodeSize, text: node.text ?? "", authorId: m.attrs.authorId ?? null, authorName: m.attrs.authorName ?? "" });
    }
  });
  return out;
}

export interface SuggestAuthor { id: number | null; name: string }

const KEY = new PluginKey("suggestions");

/** [from,to) অংশে "বাদ" প্রস্তাব বসায়; নিজের যোগ-করা অংশ সত্যিই মুছে দেয়। শেষ অবস্থানে কার্সর কোথায় যাবে তা ফেরত দেয় না — ডেকোরেশন হিসেবে ক্লায়েন্ট ঠিক করে */
function markDeletion(state: EditorState, tr: Transaction, from: number, to: number, author: SuggestAuthor) {
  const addT = state.schema.marks.suggestionAdd;
  const delT = state.schema.marks.suggestionDelete;
  const real: [number, number][] = [];
  const mark: [number, number][] = [];
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText) return;
    const a = Math.max(from, pos);
    const b = Math.min(to, pos + node.nodeSize);
    if (a >= b) return;
    const ms = node.marks;
    if (ms.some((m) => m.type === delT)) return; // আগেই বাদ-প্রস্তাব
    const own = ms.find((m) => m.type === addT && (m.attrs.authorId ?? null) === author.id);
    if (own) real.push([a, b]);
    else mark.push([a, b]);
  });
  const at = new Date().toISOString();
  for (const [a, b] of mark) tr.addMark(a, b, delT.create({ authorId: author.id, authorName: author.name, at }));
  for (const [a, b] of real.reverse()) tr.delete(a, b);
}

function graphemeBefore(text: string): number {
  if (!text) return 0;
  const seg = new Intl.Segmenter("bn", { granularity: "grapheme" });
  let last = "";
  for (const s of seg.segment(text)) last = s.segment;
  return last.length;
}
function graphemeAfter(text: string): number {
  if (!text) return 0;
  const seg = new Intl.Segmenter("bn", { granularity: "grapheme" });
  for (const s of seg.segment(text)) return s.segment.length;
  return 0;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    suggestions: {
      setSuggestMode: (on: boolean, author?: SuggestAuthor) => ReturnType;
      resolveSuggestion: (from: number, to: number, accept: boolean) => ReturnType;
      resolveAllSuggestions: (accept: boolean) => ReturnType;
    };
  }
}

function resolve(tr: Transaction, doc: PMNode, items: SuggestionItem[], accept: boolean) {
  // শেষ থেকে শুরুর দিকে — যাতে অবস্থান নড়ে না
  for (const it of [...items].sort((a, b) => b.from - a.from)) {
    const keep = (it.kind === "add") === accept;
    if (keep) {
      tr.removeMark(it.from, it.to, doc.type.schema.marks[it.kind === "add" ? "suggestionAdd" : "suggestionDelete"]);
    } else {
      tr.delete(it.from, it.to);
    }
  }
}

export const Suggestions = Extension.create({
  name: "suggestions",

  addStorage() {
    return { enabled: false, author: { id: null, name: "" } as SuggestAuthor };
  },

  addCommands() {
    return {
      setSuggestMode:
        (on, author) =>
        ({ tr, dispatch }) => {
          this.storage.enabled = on;
          if (author) this.storage.author = author;
          if (dispatch) dispatch(tr.setMeta(KEY, { on }));
          return true;
        },
      resolveSuggestion:
        (from, to, accept) =>
        ({ tr, state, dispatch }) => {
          const items = collectSuggestions(state.doc).filter((i) => i.from >= from && i.to <= to);
          if (!items.length) return false;
          if (dispatch) resolve(tr, state.doc, items, accept);
          return true;
        },
      resolveAllSuggestions:
        (accept) =>
        ({ tr, state, dispatch }) => {
          const items = collectSuggestions(state.doc);
          if (!items.length) return false;
          if (dispatch) resolve(tr, state.doc, items, accept);
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    const storage = this.storage as { enabled: boolean; author: SuggestAuthor };
    const mk = (state: EditorState) => state.schema.marks;

    function insertSuggested(view: import("@tiptap/pm/view").EditorView, from: number, to: number, text: string) {
      const { state } = view;
      const tr = state.tr;
      const at = new Date().toISOString();
      if (to > from) markDeletion(state, tr, from, to, storage.author);
      // নতুন লেখা বাদ-চিহ্নিত অংশের পরে বসে
      const pos = tr.mapping.map(to, 1);
      const addMark = mk(state).suggestionAdd.create({ authorId: storage.author.id, authorName: storage.author.name, at });
      tr.insert(pos, state.schema.text(text, [addMark]));
      tr.setSelection(TextSelection.create(tr.doc, pos + text.length));
      view.dispatch(tr.scrollIntoView());
    }

    return [
      new Plugin({
        key: KEY,
        props: {
          handleTextInput(view, from, to, text) {
            if (!storage.enabled) return false;
            insertSuggested(view, from, to, text);
            return true;
          },
          handlePaste(view, event) {
            if (!storage.enabled) return false;
            if (event.clipboardData?.files?.length) return false;
            const text = event.clipboardData?.getData("text/plain");
            if (!text) return false;
            event.preventDefault();
            const { from, to } = view.state.selection;
            insertSuggested(view, from, to, text.replace(/\r?\n+/g, " "));
            return true;
          },
          handleKeyDown(view, event) {
            if (!storage.enabled || event.isComposing) return false;
            const back = event.key === "Backspace";
            const fwd = event.key === "Delete";
            if (!back && !fwd) return false;
            const { state } = view;
            const { from, to, empty, $from } = state.selection;
            let a = from, b = to;
            if (empty) {
              if (!$from.parent.isTextblock) return false;
              const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "\uFFFC");
              const after = $from.parent.textBetween($from.parentOffset, $from.parent.content.size, undefined, "\uFFFC");
              if (back) {
                const n = event.ctrlKey || event.metaKey ? (/\S+\s*$/.exec(before)?.[0].length ?? 0) : graphemeBefore(before);
                if (!n) return false;
                a = from - n;
              } else {
                const n = event.ctrlKey || event.metaKey ? (/^\s*\S+/.exec(after)?.[0].length ?? 0) : graphemeAfter(after);
                if (!n) return false;
                b = from + n;
              }
            }
            event.preventDefault();
            const tr = state.tr;
            markDeletion(state, tr, a, b, storage.author);
            // মোছার পর কার্সর: Backspace হলে শুরুতে, Delete হলে শেষে (মোছা-চিহ্নিত অংশ টপকে যায়)
            const caret = back || !empty ? a : b;
            tr.setSelection((state.selection.constructor as typeof state.selection.constructor & { near: (p: import("@tiptap/pm/model").ResolvedPos) => typeof state.selection }).near(tr.doc.resolve(tr.mapping.map(caret, -1))));
            view.dispatch(tr.scrollIntoView());
            return true;
          },
          handleDOMEvents: {
            cut(view, event) {
              if (!storage.enabled) return false;
              const { state } = view;
              const { from, to, empty } = state.selection;
              if (empty) return false;
              const e = event as ClipboardEvent;
              e.clipboardData?.setData("text/plain", state.doc.textBetween(from, to, "\n"));
              e.preventDefault();
              const tr = state.tr;
              markDeletion(state, tr, from, to, storage.author);
              view.dispatch(tr);
              return true;
            },
          },
        },
      }),
    ];
  },
});
