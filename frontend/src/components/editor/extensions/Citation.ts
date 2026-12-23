import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";

import CitationView from "@/components/editor/nodeviews/CitationView";

export const Citation = Node.create({
  name: "citation",
  group: "inline",
  inline: true,
  atom: true,

  addAttributes() {
    return {
      text: { default: "" },
      url: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: 'sup[data-type="citation"]' }];
  },

  // read-only পাবলিক রেন্ডারিং -- native title tooltip + ঐচ্ছিক লিংক
  renderHTML({ HTMLAttributes, node }) {
    const attrs = mergeAttributes(HTMLAttributes, {
      "data-type": "citation",
      title: node.attrs.text || undefined,
      class: "citation-marker-static",
    });
    if (node.attrs.url) {
      return ["sup", attrs, ["a", { href: node.attrs.url, target: "_blank", rel: "noreferrer" }, "†"]];
    }
    return ["sup", attrs, "†"];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CitationView);
  },
});