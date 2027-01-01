import { Node, mergeAttributes } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";

import { resolveEmbed } from "@/api/embeds";
import { looksEmbeddable, PLATFORM_LABELS } from "@/lib/embedUrl";

type A = Record<string, string | null>;
const safeHttp = (u: unknown) => (typeof u === "string" && /^https?:\/\//i.test(u) ? u : "");

/**
 * সোশ্যাল/মিডিয়া এমবেড (ইউটিউব, ভিমিও, স্পটিফাই, সাউন্ডক্লাউড, X, ফেসবুক, ইনস্টাগ্রাম, টিকটক, টেলিগ্রাম…)।
 * তৃতীয় পক্ষের HTML সংরক্ষণ/রেন্ডার হয় না — শুধু লিংক ও শিরোনাম-লেখক-থাম্বনেইল। পাঠকের পাতায় "দেখুন" চাপলে তবেই iframe লোড।
 * platform/embedId সার্ভার URL থেকে নির্ণয় করে (স্যানিটাইজারে)।
 */
export const SocialEmbed = Node.create({
  name: "socialEmbed",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    const keys = ["url", "platform", "embedId", "title", "author", "thumbnail", "status", "caption"] as const;
    const out: Record<string, { default: string | null }> = {};
    for (const k of keys) out[k] = { default: k === "platform" ? "twitter" : k === "status" ? "unchecked" : k === "url" ? null : "" };
    return out;
  },

  parseHTML() {
    return [{
      tag: 'div[data-type="social-embed"]',
      getAttrs: (el) => {
        const d = (el as HTMLElement).dataset;
        return { url: d.url ?? null, platform: d.platform ?? "twitter", embedId: d.embedId ?? "", title: d.title ?? "", author: d.author ?? "", thumbnail: d.thumbnail ?? "", status: d.status ?? "unchecked", caption: d.caption ?? "" };
      },
    }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const a = node.attrs as A;
    const url = safeHttp(a.url);
    const label = PLATFORM_LABELS[a.platform ?? ""] ?? "লিংক";
    const children: unknown[] = [["span", { class: "embed-chip" }, label]];
    const thumb = safeHttp(a.thumbnail);
    if (thumb) children.push(["img", { class: "embed-thumb", src: thumb, alt: "", loading: "lazy", referrerpolicy: "no-referrer" }]);
    children.push(["a", { class: "embed-title", href: url || undefined, target: "_blank", rel: "noopener noreferrer nofollow" }, a.title || url || "লিংক"]);
    if (a.author) children.push(["span", { class: "embed-author" }, a.author]);
    children.push(["button", { type: "button", class: "embed-load" }, "দেখুন (পোস্টটি এখানে লোড হবে)"]);
    if (a.caption) children.push(["span", { class: "embed-caption" }, a.caption]);
    return ["div", mergeAttributes(HTMLAttributes, {
      "data-type": "social-embed", class: "embed-card", "data-platform": a.platform, "data-url": url, "data-embed-id": a.embedId,
      "data-title": a.title, "data-author": a.author, "data-thumbnail": thumb, "data-status": a.status, "data-caption": a.caption,
    }), ...children] as never;
  },

  addNodeView() {
    return ({ node, getPos, editor }) => {
      const a = node.attrs as A;
      const dom = document.createElement("div");
      dom.className = `embed-card embed-editor is-${a.status}`;
      dom.contentEditable = "false";
      const head = document.createElement("div");
      head.className = "embed-row";
      const chip = document.createElement("span");
      chip.className = "embed-chip";
      chip.textContent = PLATFORM_LABELS[a.platform ?? ""] ?? "লিংক";
      const state = document.createElement("span");
      state.className = "embed-state";
      state.textContent = a.status === "broken" ? "● পাওয়া যাচ্ছে না" : a.status === "ok" ? "● লিংক সচল" : "● যাচাই হয়নি";
      head.append(chip, state);
      const thumb = safeHttp(a.thumbnail);
      if (thumb) {
        const img = document.createElement("img");
        img.className = "embed-thumb";
        img.src = thumb; img.alt = ""; img.referrerPolicy = "no-referrer";
        dom.append(img);
      }
      const title = document.createElement("div");
      title.className = "embed-title";
      title.textContent = a.title || a.url || "";
      const meta = document.createElement("div");
      meta.className = "embed-author";
      meta.textContent = [a.author, a.url].filter(Boolean).join(" · ");
      const actions = document.createElement("div");
      actions.className = "embed-actions";
      const recheck = document.createElement("button");
      recheck.type = "button"; recheck.textContent = "আবার যাচাই";
      recheck.onclick = async () => {
        recheck.disabled = true; recheck.textContent = "যাচাই হচ্ছে…";
        try {
          const r = await resolveEmbed(String(a.url));
          const pos = getPos();
          if (typeof pos === "number") {
            editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, title: r.title || a.title, author: r.author || a.author, thumbnail: r.thumbnail || a.thumbnail, status: r.status }));
          }
        } catch { recheck.textContent = "যাচাই ব্যর্থ — পরে চেষ্টা করুন"; recheck.disabled = false; }
      };
      const remove = document.createElement("button");
      remove.type = "button"; remove.textContent = "সরান";
      remove.onclick = () => { const pos = getPos(); if (typeof pos === "number") editor.view.dispatch(editor.state.tr.delete(pos, pos + node.nodeSize)); };
      actions.append(recheck, remove);
      dom.append(head, title, meta, actions);
      if (a.status === "broken") {
        const warn = document.createElement("div");
        warn.className = "embed-warn";
        warn.textContent = "মূল পোস্ট আর পাওয়া যাচ্ছে না — প্রকাশের আগে সরান বা সাধারণ লিংকে বদলান।";
        dom.append(warn);
      }
      return { dom };
    };
  },

  // একা এক লাইনের চেনা লিংক পেস্ট করলে "এমবেড বসাবেন?" প্রম্পট (EmbedPastePrompt শোনে)
  addProseMirrorPlugins() {
    return [new Plugin({
      props: {
        handlePaste: (view, event) => {
          if (!view.editable) return false;
          const text = event.clipboardData?.getData("text/plain") ?? "";
          const url = looksEmbeddable(text);
          if (!url || !view.state.selection.empty) return false;
          event.preventDefault();
          window.dispatchEvent(new CustomEvent("editor:embed-paste", { detail: { url, pos: view.state.selection.from } }));
          return true;
        },
      },
    })];
  },
});
