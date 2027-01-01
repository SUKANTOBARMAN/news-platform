import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";

import BeforeAfterView from "@/components/editor/nodeviews/BeforeAfterView";

/** আগে–পরে: একই জায়গার দুটি ছবি পাশাপাশি (মোবাইলে ওপর-নিচ)। পাঠকের পাতায় স্ট্যাটিক HTML। */
export const BeforeAfter = Node.create({
  name: "beforeAfter",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      before: { default: "" },
      after: { default: "" },
      beforeLabel: { default: "আগে" },
      afterLabel: { default: "পরে" },
      alt: { default: "" },
      caption: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: 'figure[data-type="before-after"]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const a = node.attrs as Record<string, string>;
    const pane = (src: string, label: string) => [
      "div",
      { class: "ba-pane" },
      ["img", { src, alt: `${label}${a.alt ? `: ${a.alt}` : ""}`, loading: "lazy" }],
      ["span", { class: "ba-label" }, label],
    ];
    const kids: unknown[] = [["div", { class: "ba-grid" }, pane(a.before, a.beforeLabel || "আগে"), pane(a.after, a.afterLabel || "পরে")]];
    if (a.caption) kids.push(["figcaption", {}, a.caption]);
    return ["figure", mergeAttributes(HTMLAttributes, { "data-type": "before-after", class: "before-after" }), ...kids] as never;
  },

  addNodeView() {
    return ReactNodeViewRenderer(BeforeAfterView);
  },
});
