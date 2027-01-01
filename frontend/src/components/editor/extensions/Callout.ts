import { Node, mergeAttributes } from "@tiptap/core";

/** তথ্যবাক্স / কলআউট — "সংক্ষেপে", "জানা দরকার", সতর্কতা ইত্যাদির জন্য। ভেতরে সাধারণ অনুচ্ছেদ থাকে। */
export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      tone: {
        default: "info",
        parseHTML: (el) => el.getAttribute("data-tone") || "info",
        renderHTML: (a) => ({ "data-tone": a.tone }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'aside[data-type="callout"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["aside", mergeAttributes(HTMLAttributes, { "data-type": "callout", class: "callout-box" }), 0];
  },

  addCommands() {
    return {
      toggleCallout:
        (tone: string = "info") =>
        ({ commands, editor }: { commands: any; editor: any }) =>
          editor.isActive("callout") ? commands.lift("callout") : commands.wrapIn("callout", { tone }),
    } as any;
  },
});
