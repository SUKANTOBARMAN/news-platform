import { Node, mergeAttributes } from "@tiptap/core";

/**
 * সততার নোট: এটা আসল Twitter/Instagram oEmbed API কল করে না (সেজন্য একটা
 * external script/widget লাগবে, যা published পেজে CSP restriction-এর কারণে
 * জটিল) -- শুধু URL সংরক্ষণ করে একটা লিংক-প্রিভিউ কার্ড দেখায়। প্রোডাকশনে
 * চাইলে react-tweet বা platform-এর official embed script যোগ করা যাবে।
 */
export const SocialEmbed = Node.create({
  name: "socialEmbed",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      url: { default: null },
      platform: { default: "twitter" }, // twitter, instagram, facebook
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="social-embed"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "social-embed" })];
  },

  addNodeView() {
    return ({ node }) => {
      const container = document.createElement("div");
      container.className = "social-embed-placeholder";
      container.innerHTML = `
        <div class="social-embed-icon">${node.attrs.platform === "twitter" ? "𝕏" : node.attrs.platform === "instagram" ? "📷" : "📘"}</div>
        <a href="${node.attrs.url}" target="_blank" rel="noreferrer" class="social-embed-link">${node.attrs.url}</a>
      `;
      return { dom: container };
    };
  },
});