import { Node, mergeAttributes } from "@tiptap/core";

/**
 * বড় হাইলাইটেড উক্তি ব্লক -- blockquote থেকে আলাদা কারণ এটা visually অনেক
 * বেশি প্রকট (বড় ফন্ট, কেন্দ্রীভূত), সাধারণ উদ্ধৃতি না বরং একটা "featured"
 * quote যেটা পাঠকের চোখ আকর্ষণ করার জন্য। NYT/Guardian-স্টাইল আর্টিকেলে
 * এই প্যাটার্ন খুব সাধারণ।
 */
export const PullQuote = Node.create({
  name: "pullQuote",
  group: "block",
  content: "inline*",
  defining: true,

  addAttributes() {
    return {
      attribution: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-attribution"),
        renderHTML: (attributes) => {
          if (!attributes.attribution) return {};
          return { "data-attribution": attributes.attribution };
        },
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="pull-quote"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "pull-quote" }), 0];
  },

  addCommands() {
    return {
      setPullQuote:
        () =>
        ({ commands }: any) =>
          commands.setNode(this.name),
    } as any;
  },
});