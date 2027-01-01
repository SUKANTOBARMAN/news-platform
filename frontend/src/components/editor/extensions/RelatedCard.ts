import { Node, mergeAttributes } from "@tiptap/core";

/**
 * "এটাও পড়ুন" ইনলাইন কার্ড — অন্য একটি প্রকাশিত লেখার রেফারেন্স (ছবি + শিরোনাম)।
 * পাঠক ও এডিটর দুই জায়গাতেই একই স্ট্যাটিক রেন্ডার; কার্ড পাঠকের জন্য সাধারণ লিংক।
 */
export const RelatedCard = Node.create({
  name: "relatedCard",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      articleId: { default: null },
      slug: { default: "" },
      headline: { default: "" },
      image: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: 'aside[data-type="related-card"]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const { slug, headline, image } = node.attrs as { slug: string; headline: string; image: string };
    const body: unknown[] = [];
    if (image) body.push(["img", { src: image, alt: "", loading: "lazy", class: "rc-img" }]);
    body.push([
      "span",
      { class: "rc-text" },
      ["span", { class: "rc-label" }, "এটাও পড়ুন"],
      ["span", { class: "rc-title" }, headline || "(শিরোনাম নেই)"],
    ]);
    return [
      "aside",
      mergeAttributes(HTMLAttributes, { "data-type": "related-card", class: "related-card", contenteditable: "false" }),
      ["a", { href: slug ? `/articles/${slug}` : "#", class: "rc-link" }, ...body],
    ] as never;
  },
});
