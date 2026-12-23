import type { Editor, Range } from "@tiptap/core";

export interface SlashCommandItem {
  title: string;
  description: string;
  icon: string;
  command: (props: { editor: Editor; range: Range }) => void;
}

export const SLASH_COMMAND_ITEMS: SlashCommandItem[] = [
  {
    title: "হেডিং ১",
    description: "বড় সেকশন হেডিং",
    icon: "H1",
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setNode("heading", { level: 1 }).run(),
  },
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
      const url = window.prompt("YouTube ভিডিওর URL দাও:");
      editor.chain().focus().deleteRange(range).run();
      if (url) editor.chain().focus().setYoutubeVideo({ src: url }).run();
    },
  },
  {
    title: "Twitter/X পোস্ট",
    description: "টুইট এম্বেড করো",
    icon: "𝕏",
    command: ({ editor, range }) => {
      const url = window.prompt("Twitter/X পোস্টের URL দাও:");
      editor.chain().focus().deleteRange(range).run();
      if (url) editor.chain().focus().insertContent({ type: "socialEmbed", attrs: { url, platform: "twitter" } }).run();
    },
  },
    {
    title: "অডিও এম্বেড",
    description: "পডকাস্ট ক্লিপ বা অডিও ফাইল",
    icon: "🎧",
    command: ({ editor, range }) => {
      const url = window.prompt("অডিও ফাইলের URL দাও:");
      editor.chain().focus().deleteRange(range).run();
      if (url) editor.chain().focus().insertContent({ type: "audioEmbed", attrs: { url, title: "" } }).run();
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
    title: "ফুটনোট / সাইটেশন",
    description: "তথ্যের উৎস উল্লেখ করো",
    icon: "†",
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).insertContent({ type: "citation", attrs: { text: "", url: "" } }).run(),
  },
];