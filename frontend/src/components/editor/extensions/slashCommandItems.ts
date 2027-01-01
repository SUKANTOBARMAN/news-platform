import type { Editor, Range } from "@tiptap/core";

/** স্ল্যাশ মেনু থেকে ডায়ালগ খুলতে — FixedToolbar এই ইভেন্ট শোনে */
export function openEditorDialog(kind: "link" | "youtube" | "audio" | "social") {
  window.dispatchEvent(new CustomEvent("editor:dialog", { detail: kind }));
}

export function openRelatedPicker() {
  window.dispatchEvent(new CustomEvent("editor:related"));
}

export interface SlashCommandItem {
  title: string;
  description: string;
  icon: string;
  command: (props: { editor: Editor; range: Range }) => void;
}

export const SLASH_COMMAND_ITEMS: SlashCommandItem[] = [
  {
    title: "হেডিং ২",
    description: "মাঝারি সেকশন হেডিং",
    icon: "H2",
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setNode("heading", { level: 2 }).run(),
  },
  {
    title: "হেডিং ৩",
    description: "ছোট সেকশন হেডিং",
    icon: "H3",
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setNode("heading", { level: 3 }).run(),
  },
  {
    title: "বুলেট লিস্ট",
    description: "সাধারণ পয়েন্ট তালিকা",
    icon: "•",
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).toggleBulletList().run(),
  },
  {
    title: "নাম্বার লিস্ট",
    description: "ক্রমসংখ্যাযুক্ত তালিকা",
    icon: "1.",
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).toggleOrderedList().run(),
  },
  {
    title: "উক্তি (Blockquote)",
    description: "সাধারণ উদ্ধৃতি",
    icon: "❝",
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).toggleBlockquote().run(),
  },
  {
    title: "Pull Quote",
    description: "বড় হাইলাইটেড ফিচার্ড উক্তি",
    icon: "❝❞",
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).insertContent({ type: "pullQuote", content: [] }).run(),
  },
  {
    title: "বিভাজক রেখা",
    description: "সেকশন আলাদা করার লাইন",
    icon: "—",
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setHorizontalRule().run(),
  },
  {
    title: "Drop Cap",
    description: "প্যারাগ্রাফের প্রথম অক্ষর বড় স্টাইলে",
    icon: "A",
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      editor.chain().focus().updateAttributes("paragraph", { dropCap: true }).run();
    },
  },
  {
    title: "YouTube ভিডিও",
    description: "ইউটিউব ভিডিও এম্বেড করো",
    icon: "▶",
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      openEditorDialog("youtube");
    },
  },
  {
    title: "Twitter/X পোস্ট",
    description: "টুইট এম্বেড করো",
    icon: "𝕏",
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      openEditorDialog("social");
    },
  },
    {
    title: "অডিও এম্বেড",
    description: "পডকাস্ট ক্লিপ বা অডিও ফাইল",
    icon: "🎧",
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      openEditorDialog("audio");
    },
  },

    {
    title: "ছবির গ্যালারি",
    description: "একাধিক ছবি নিয়ে গ্রিড গ্যালারি",
    icon: "🖼",
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).insertContent({ type: "imageGallery", attrs: { images: [] } }).run();
    },
  },

  {
    title: "আগে–পরে ছবি",
    description: "একই জায়গার দুটি ছবি পাশাপাশি",
    icon: "◫",
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).insertContent({ type: "beforeAfter", attrs: { before: "", after: "" } }).run(),
  },
  {
    title: "এটাও পড়ুন কার্ড",
    description: "অন্য প্রকাশিত লেখার কার্ড খুঁজে বসাও",
    icon: "📰",
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      openRelatedPicker();
    },
  },
  {
    title: "তথ্যবাক্স (কলআউট)",
    description: "\"সংক্ষেপে\" / \"জানা দরকার\" ধরনের বক্স",
    icon: "ℹ",
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      (editor.chain().focus() as any).toggleCallout("info").run();
    },
  },
  {
    title: "ফুটনোট / সাইটেশন",
    description: "তথ্যের উৎস উল্লেখ করো",
    icon: "†",
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).insertContent({ type: "citation", attrs: { text: "", url: "" } }).run(),
  },
];