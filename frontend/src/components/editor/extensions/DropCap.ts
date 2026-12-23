import Paragraph from "@tiptap/extension-paragraph";

/**
 * Paragraph node-কে extend করে একটা "dropCap" boolean attribute যোগ করে।
 * true হলে একটা CSS ক্লাস (drop-cap) যোগ হয়, যেটা প্রথম অক্ষরকে বড়/স্টাইলাইজড
 * করে (দেখো index.css-এর .drop-cap স্টাইল)। টগল করা হয় FixedToolbar-এর
 * "Drop Cap" বাটন দিয়ে, cursor যে প্যারাগ্রাফে আছে সেটার উপর প্রয়োগ হয়।
 */
export const DropCapParagraph = Paragraph.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      dropCap: {
        default: false,
        parseHTML: (element) => element.classList.contains("drop-cap"),
        renderHTML: (attributes) => {
          if (!attributes.dropCap) return {};
          return { class: "drop-cap" };
        },
      },
    };
  },
});