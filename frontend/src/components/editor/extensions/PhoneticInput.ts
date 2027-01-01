import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";

import { avroParse } from "@/lib/avroPhonetic";

/**
 * ফোনেটিক (অভ্র-স্টাইল) বাংলা টাইপিং: ইংরেজি অক্ষরে "bangla" লিখে স্পেস/বিরামচিহ্ন বা Enter চাপলে শব্দটি "বাংলা" হয়ে যায়।
 * চালু/বন্ধ: editor.commands.setPhonetic(true|false) বা Ctrl+Shift+B।
 */
declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    phoneticInput: { setPhonetic: (on?: boolean) => ReturnType };
  }
}

const KEY = new PluginKey("phoneticInput");

export const PhoneticInput = Extension.create({
  name: "phoneticInput",

  addStorage() {
    return { enabled: false };
  },

  addCommands() {
    return {
      setPhonetic:
        (on) =>
        ({ editor, tr, dispatch }) => {
          const next = on ?? !this.storage.enabled;
          this.storage.enabled = next;
          if (dispatch) {
            tr.setMeta(KEY, { enabled: next });
            dispatch(tr);
          }
          void editor;
          return true;
        },
    };
  },

  addKeyboardShortcuts() {
    return { "Mod-Shift-b": () => this.editor.commands.setPhonetic() };
  },

  addProseMirrorPlugins() {
    const storage = this.storage as { enabled: boolean };

    /** কার্সরের ঠিক আগের ল্যাটিন শব্দটিকে বাংলায় বদলায়; বদলালে true */
    function convertBefore(view: import("@tiptap/pm/view").EditorView, pos: number, trailing = ""): boolean {
      const $pos = view.state.doc.resolve(pos);
      if (!$pos.parent.isTextblock || $pos.parent.type.name === "codeBlock") return false;
      const before = $pos.parent.textBetween(0, $pos.parentOffset, undefined, "\uFFFC");
      const m = /[A-Za-z]+$/.exec(before);
      if (!m) return false;
      const bn = avroParse(m[0]);
      if (!bn) return false;
      const marks = $pos.marks();
      const tr = view.state.tr.replaceWith(pos - m[0].length, pos, view.state.schema.text(bn + trailing, marks));
      view.dispatch(tr);
      return true;
    }

    return [
      new Plugin({
        key: KEY,
        props: {
          handleTextInput(view, from, to, text) {
            if (!storage.enabled || from !== to) return false;
            // শব্দ-শেষের চিহ্ন: ল্যাটিন অক্ষর ও Avro-র নিজস্ব চিহ্ন (^ ` $ ,) বাদে বাকি
            if (text.length !== 1 || /[A-Za-z^`$]/.test(text)) return false;
            return convertBefore(view, from, text === "." ? "।" : text);
          },
          handleKeyDown(view, event) {
            if (!storage.enabled || event.key !== "Enter" || event.isComposing) return false;
            convertBefore(view, view.state.selection.from);
            return false;
          },
        },
      }),
    ];
  },
});
