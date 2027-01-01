import { Node, mergeAttributes } from "@tiptap/core";

/**
 * সততার নোট: এটা যেকোনো audio URL সরাসরি HTML5 <audio> ট্যাগে embed করে --
 * PodcastEpisode-এর সাথে সরাসরি সংযুক্ত না (সেটা backend-এ আলাদা মডিউল),
 * শুধু একটা raw audio file URL (আপলোড করা media অথবা বাইরের লিংক) কাজ করবে।
 */
export const AudioEmbed = Node.create({
  name: "audioEmbed",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      url: { default: null },
      title: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="audio-embed"]' }];
  },

  renderHTML({ HTMLAttributes, node }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-type": "audio-embed" }),
      ["p", { class: "audio-embed-label" }, `🎧 ${node.attrs.title || "অডিও ক্লিপ"}`],
      ["audio", { controls: "true", src: node.attrs.url }],
    ];
  },

  addNodeView() {
    return ({ node }) => {
      const container = document.createElement("div");
      container.className = "audio-embed-block";
      container.contentEditable = "false";

      const label = document.createElement("p");
      label.className = "audio-embed-label";
      label.textContent = `🎧 ${node.attrs.title || "অডিও ক্লিপ"}`;

      const audio = document.createElement("audio");
      audio.controls = true;
      audio.src = node.attrs.url;

      container.appendChild(label);
      container.appendChild(audio);
      return { dom: container };
    };
  },
});