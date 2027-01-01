import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";

import ArticleImageView from "@/components/editor/nodeviews/ArticleImageView";

export const ArticleImage = Node.create({
  name: "articleImage",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: null },
      alt: { default: "" },
      caption: { default: "" },
      credit: { default: "" },
      // বিন্যাস: left | center | right | wide ; width = কনটেন্ট-প্রস্থের শতকরা (২০–১০০)
      align: { default: "center" },
      width: { default: 100 },
      // সাময়িক ফ্ল্যাগ: সদ্য বসানো ছবির ক্যাপশন বক্সে কার্সর নেওয়ার জন্য।
      // HTML-এ যায় না, আর ফোকাস হওয়ার পরই false হয়ে যায়।
      autoFocusCaption: { default: false, rendered: false, parseHTML: () => false },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'figure[data-type="article-image"]',
        getAttrs: (dom) => {
          const el = dom as HTMLElement;
          const img = el.querySelector("img");
          const figcaption = el.querySelector("figcaption");
          return {
            src: img?.getAttribute("src") ?? null,
            alt: img?.getAttribute("alt") ?? "",
            caption: figcaption?.getAttribute("data-caption") ?? "",
            credit: figcaption?.getAttribute("data-credit") ?? "",
            align: el.getAttribute("data-align") ?? "center",
            width: Number(el.getAttribute("data-width")) || 100,
          };
        },
      },
    ];
  },

  // শুধু পাবলিক (read-only) পেজের জন্য; এডিটরে নিচের NodeView দেখায়
  renderHTML({ HTMLAttributes, node }) {
    const children: unknown[] = [["img", { src: node.attrs.src, alt: node.attrs.alt || "" }]];
    if (node.attrs.caption || node.attrs.credit) {
      const captionChildren: unknown[] = [];
      if (node.attrs.caption) captionChildren.push(["span", { class: "image-caption-text" }, node.attrs.caption]);
      if (node.attrs.credit) captionChildren.push(["span", { class: "image-credit-text" }, `ছবি: ${node.attrs.credit}`]);
      children.push([
        "figcaption",
        { "data-caption": node.attrs.caption, "data-credit": node.attrs.credit },
        ...captionChildren,
      ]);
    }
    const align = ["left", "center", "right", "wide"].includes(node.attrs.align) ? node.attrs.align : "center";
    const width = Math.min(100, Math.max(20, Number(node.attrs.width) || 100));
    return [
      "figure",
      mergeAttributes(HTMLAttributes, {
        "data-type": "article-image",
        "data-align": align,
        "data-width": String(width),
        class: `img-align-${align}`,
        style: align === "wide" ? undefined : `width:${width}%`,
      }),
      ...children,
    ] as never;
  },

  addNodeView() {
    return ReactNodeViewRenderer(ArticleImageView);
  },
});