import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

import { BN_WORD, checkable, spell } from "@/lib/spell";

const KEY = new PluginKey("spellcheck");

interface Hit { word: string; from: number; to: number }

function words(doc: PMNode): Hit[] {
  const hits: Hit[] = [];
  doc.descendants((node, pos, parent) => {
    if (!node.isText || !node.text) return;
    if (parent?.type.name === "codeBlock") return;
    if (node.marks.some((m) => m.type.name === "suggestionDelete")) return;
    const re = new RegExp(BN_WORD.source, "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(node.text))) {
      const raw = m[0];
      const w = raw.replace(/^[\u200c\u200d]+|[\u200c\u200d]+$/g, "");
      if (!w || !checkable(w)) continue;
      const from = pos + m.index + raw.indexOf(w);
      hits.push({ word: w, from, to: from + w.length });
    }
  });
  return hits;
}

/** বানান-পরীক্ষা: ভুল শব্দের নিচে ঢেউ-দাগ। শব্দ লেখার মুহূর্তে (কার্সর শব্দের শেষে) দাগ পড়ে না। */
export const SpellCheck = Extension.create({
  name: "spellcheck",

  addStorage() {
    return { enabled: false, count: 0 };
  },

  addProseMirrorPlugins() {
    const ext = this;
    return [
      new Plugin({
        key: KEY,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, old, _o, state) {
            if (!ext.storage.enabled) return DecorationSet.empty;
            if (!tr.docChanged && !tr.getMeta(KEY) && !tr.selectionSet) return old.map(tr.mapping, tr.doc);
            const { from: sf, empty } = state.selection;
            const decos: Decoration[] = [];
            let n = 0;
            for (const h of words(state.doc)) {
              if (!spell.isKnownBad(h.word)) continue;
              n++;
              if (empty && sf >= h.from && sf <= h.to) continue; // এখন লেখা হচ্ছে
              decos.push(Decoration.inline(h.from, h.to, { class: "sp-err", "data-sp": h.word }));
            }
            ext.storage.count = n;
            return DecorationSet.create(state.doc, decos);
          },
        },
        props: { decorations(state) { return KEY.getState(state); } },
        view(view) {
          let timer: ReturnType<typeof setTimeout> | null = null;
          const run = () => {
            if (!ext.storage.enabled || spell.status !== "ready") return;
            const list: string[] = [];
            for (const h of words(view.state.doc)) if (!spell.isChecked(h.word)) list.push(h.word);
            if (!list.length) return;
            void spell.check(list).then(() => view.dispatch(view.state.tr.setMeta(KEY, true)));
          };
          const off = spell.onChange(() => { run(); view.dispatch(view.state.tr.setMeta(KEY, true)); });
          return {
            update(v, prev) { if (v.state.doc !== prev.doc) { if (timer) clearTimeout(timer); timer = setTimeout(run, 500); } },
            destroy() { if (timer) clearTimeout(timer); off(); },
          };
        },
      }),
    ];
  },

  addCommands() {
    return {
      setSpellcheck:
        (on: boolean) =>
        ({ editor, tr, dispatch }: { editor: any; tr: any; dispatch: any }) => {
          this.storage.enabled = on;
          editor.view.dom.setAttribute("spellcheck", on ? "false" : "true"); // নিজস্ব পরীক্ষা চালু থাকলে ব্রাউজারেরটি বন্ধ
          if (dispatch) dispatch(tr.setMeta(KEY, true));
          return true;
        },
    } as any;
  },
});

export { KEY as SPELL_KEY };
