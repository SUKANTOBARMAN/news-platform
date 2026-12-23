import CharacterCount from "@tiptap/extension-character-count";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import {Table } from "@tiptap/extension-table";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TableRow from "@tiptap/extension-table-row";
import TextAlign from "@tiptap/extension-text-align";
import {TextStyle} from "@tiptap/extension-text-style";
import Underline from "@tiptap/extension-underline";
import Youtube from "@tiptap/extension-youtube";
import StarterKit from "@tiptap/starter-kit";
import { common, createLowlight } from "lowlight";

import { ArticleImage } from "@/components/editor/extensions/ArticleImage";
import { AudioEmbed } from "@/components/editor/extensions/AudioEmbed";
import { DropCapParagraph } from "@/components/editor/extensions/DropCap";
import { ImageGallery } from "@/components/editor/extensions/ImageGalleryNode";
import { PullQuote } from "@/components/editor/extensions/PullQuote";
import { SlashCommand } from "@/components/editor/extensions/SlashCommand";
import { SocialEmbed } from "@/components/editor/extensions/SocialEmbed";
import { Citation } from "@/components/editor/extensions/Citation";
import { EditorialCommentMark } from "@/components/editor/extensions/EditorialCommentMark";

const lowlight = createLowlight(common);

/** node/mark specs যা এডিটিং ও রিড-অনলি রেন্ডারিং দুই জায়গাতেই দরকার (renderHTML/parseHTML আছে, কিন্তু কোনো ProseMirror plugin না)। */
function getSharedExtensions() {
  return [
    StarterKit.configure({ paragraph: false, codeBlock: false, link: false, underline: false }),
    DropCapParagraph,
    Underline,
    TextStyle,
    Color,
    Highlight.configure({ multicolor: true }),
    Subscript,
    Superscript,
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    CharacterCount,
    ArticleImage,
    Youtube.configure({ width: 640, height: 360, HTMLAttributes: { class: "youtube-embed" } }),
    Link.configure({ openOnClick: false, autolink: true }),
    PullQuote,
    SocialEmbed,
    AudioEmbed,
    ImageGallery,
    CodeBlockLowlight.configure({ lowlight }),
    Table.configure({ resizable: true }),
    TableRow,
    TableHeader,
    TableCell,
    Citation,
  ];
}

/** ইন্টার‍্যাক্টিভ এডিটরে ব্যবহারের জন্য -- SlashCommand-সহ পূর্ণ লিস্ট। */
export function getEditorExtensions() {
  return [
    ...getSharedExtensions(),
    Placeholder.configure({ placeholder: "লেখো..." }),
    SlashCommand,
  ];
}

/**
 * পাবলিক পেজে read-only রেন্ডারিং-এর জন্য -- SlashCommand বাদ (এটা একটা
 * ProseMirror plugin রেজিস্টার করে যার জন্য পূর্ণ ইন্টার‍্যাক্টিভ editor view
 * লাগে, যা generateHTML()-এ নেই -- আগে এটাই আর্টিকেল পড়তে গেলে ক্র্যাশ করছিল)।
 * Placeholder-ও বাদ (খালি কনটেন্টে placeholder দেখানোর দরকার নেই read-only-তে)।
 */
export function getReadOnlyExtensions() {
  return getSharedExtensions();
}

export function getEditorOnlyExtensions() {
  return [...getEditorExtensions(), EditorialCommentMark];
}