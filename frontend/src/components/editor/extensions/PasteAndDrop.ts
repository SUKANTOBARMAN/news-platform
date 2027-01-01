import { bijoyToUnicodeSafe, isBijoyText } from "@/lib/banglaText";
import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";

export interface PasteAndDropOptions {
  /** ছবির ফাইল আপলোড করে ব্যবহারযোগ্য URL (ও alt) ফেরত দেবে */
  uploadImage: ((file: File) => Promise<{ src: string; alt?: string }>) | null;
  onError: ((message: string) => void) | null;
  onInfo?: ((message: string) => void) | null;
}

/** ওয়ার্ড/গুগল-ডক্স/ওয়েব থেকে পেস্ট করা এইচটিএমএল-এর জঞ্জাল ছাঁটা + ছবি পেস্ট/ড্র্যাগ-ড্রপে আপলোড */
export function cleanPastedHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("style, script, meta, link, title, xml, o\\:p, iframe, object, embed, form, input, button").forEach((n) => n.remove());
  // কমেন্ট নোড (Word-এর <!--[if ...]>) মোছা
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_COMMENT);
  const comments: Node[] = [];
  while (walker.nextNode()) comments.push(walker.currentNode);
  comments.forEach((c) => c.parentNode?.removeChild(c));
  doc.body.querySelectorAll<HTMLElement>("*").forEach((el) => {
    const keepAlign = el.style?.textAlign;
    const isBold = /^(bold|[6-9]00)$/.test(el.style?.fontWeight || "");
    const isItalic = el.style?.fontStyle === "italic";
    // Google Docs: <b style="font-weight:normal"> মোড়ক — এটা আসলে bold নয়
    if (el.tagName === "B" && el.style?.fontWeight === "normal") {
      el.replaceWith(...Array.from(el.childNodes));
      return;
    }
    for (const attr of Array.from(el.attributes)) {
      if (el.tagName === "A" && attr.name === "href") continue;
      if (el.tagName === "IMG" && (attr.name === "src" || attr.name === "alt")) continue;
      if (["colspan", "rowspan"].includes(attr.name)) continue;
      el.removeAttribute(attr.name);
    }
    if (keepAlign && ["left", "center", "right", "justify"].includes(keepAlign)) el.style.textAlign = keepAlign;
    if (el.tagName === "SPAN") {
      // শুধু শৈলী বহনকারী স্প্যান: bold/italic থাকলে ট্যাগে রূপান্তর, নইলে খুলে ফেলা
      const frag = document.createDocumentFragment();
      let inner: Node[] = Array.from(el.childNodes);
      const wrap = (tag: string) => {
        const w = document.createElement(tag);
        inner.forEach((n) => w.appendChild(n));
        inner = [w];
      };
      if (isItalic) wrap("em");
      if (isBold) wrap("strong");
      inner.forEach((n) => frag.appendChild(n));
      el.replaceWith(frag);
    }
  });
  // খালি অনুচ্ছেদ/স্প্যান বাদ, h1→h2 (পাতার H1 হলো শিরোনাম)
  doc.body.querySelectorAll("h1").forEach((h) => {
    const h2 = document.createElement("h2");
    h2.innerHTML = h.innerHTML;
    h.replaceWith(h2);
  });
  doc.body.querySelectorAll("p").forEach((p) => {
    if (!p.textContent?.trim() && !p.querySelector("img, br")) p.remove();
  });
  return doc.body.innerHTML;
}

export const PasteAndDrop = Extension.create<PasteAndDropOptions>({
  name: "pasteAndDrop",

  addOptions() {
    return { uploadImage: null, onError: null };
  },

  addProseMirrorPlugins() {
    const { uploadImage, onError, onInfo } = this.options;
    const editor = this.editor;

    async function insertFiles(files: File[], pos?: number) {
      if (!uploadImage) return;
      for (const file of files) {
        try {
          const { src, alt } = await uploadImage(file);
          const node = { type: "articleImage", attrs: { src, alt: alt ?? "", caption: "", credit: "", autoFocusCaption: true } };
          if (pos !== undefined) editor.chain().focus().insertContentAt(pos, node as never).run();
          else editor.chain().focus().insertContent(node as never).run();
        } catch {
          onError?.("ছবি আপলোড করা যায়নি");
        }
      }
    }

    return [
      new Plugin({
        key: new PluginKey("pasteAndDrop"),
        props: {
          transformPastedHTML: (html) => cleanPastedHtml(html),
          handlePaste: (_view, event) => {
            // পুরনো Bijoy ফন্টের লেখা পেস্ট করলে আপনা-আপনি ইউনিকোড হয়
            const plain = event.clipboardData?.getData("text/plain") ?? "";
            if (plain && isBijoyText(plain) && !event.clipboardData?.files?.length) {
              event.preventDefault();
              const paras = bijoyToUnicodeSafe(plain).split(/\r?\n+/).filter((l) => l.trim());
              editor.chain().focus().insertContent(
                paras.length > 1 ? paras.map((t) => ({ type: "paragraph", content: [{ type: "text", text: t }] })) : paras[0] ?? "",
              ).run();
              onInfo?.("Bijoy লেখা ইউনিকোডে রূপান্তর করে বসানো হয়েছে");
              return true;
            }
            const files = Array.from(event.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
            if (!files.length || !uploadImage) return false;
            event.preventDefault();
            void insertFiles(files);
            return true;
          },
          handleDrop: (view, event) => {
            const files = Array.from(event.dataTransfer?.files ?? []).filter((f) => f.type.startsWith("image/"));
            if (!files.length || !uploadImage) return false;
            event.preventDefault();
            const at = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
            void insertFiles(files, at);
            return true;
          },
        },
      }),
    ];
  },
});
