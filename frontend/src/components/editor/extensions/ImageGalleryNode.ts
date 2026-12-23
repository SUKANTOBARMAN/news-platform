import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";

import ImageGalleryView from "@/components/editor/nodeviews/ImageGalleryView";

export interface GalleryImage {
  url: string;
  alt: string;
  caption?: string;
  credit?: string;
}

/** মোজাইকে সর্বোচ্চ কয়টা ছবি দেখানো হবে; বাকিগুলো "+N" ওভারলে আর লাইটবক্সে থাকে */
const MAX_VISIBLE = 5;

export const ImageGallery = Node.create({
  name: "imageGallery",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      images: {
        default: [] as GalleryImage[],
        parseHTML: (element) => {
          const raw = element.getAttribute("data-images");
          try {
            return raw ? JSON.parse(raw) : [];
          } catch {
            return [];
          }
        },
        renderHTML: (attributes) => ({
          "data-images": JSON.stringify(attributes.images ?? []),
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="image-gallery"]' }];
  },

  /**
   * শুধু পাবলিক (read-only) পেজে ব্যবহৃত হয়। সব ছবিই DOM-এ থাকে (৫টার পরেরগুলো
   * CSS দিয়ে লুকানো) -- যাতে লাইটবক্স DOM থেকে পুরো তালিকা পড়তে পারে।
   * ক্যাপশন/ক্রেডিট figure-এর data-attribute-এ রাখা হয়, দৃশ্যমান টেক্সট হিসেবে না।
   */
  renderHTML({ HTMLAttributes, node }) {
    const images: GalleryImage[] = node.attrs.images ?? [];
    const total = images.length;

    const figures: unknown[] = images.map((img, index) => {
      const isOverflowSlot = total > MAX_VISIBLE && index === MAX_VISIBLE - 1;
      const attrs: Record<string, string> = {
        class: "gallery-mosaic-item",
        "data-index": String(index),
        "data-caption": img.caption ?? "",
        "data-credit": img.credit ?? "",
      };
      if (isOverflowSlot) {
        attrs["data-more"] = `+${(total - MAX_VISIBLE).toLocaleString("bn-BD")}`;
      }
      return ["figure", attrs, ["img", { src: img.url, alt: img.alt || "", loading: "lazy" }]];
    });

    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "image-gallery",
        class: `gallery-mosaic gallery-count-${Math.min(total, MAX_VISIBLE)}`,
        "data-label": `ফটো গ্যালারি · ${total.toLocaleString("bn-BD")}টি ছবি`,
      }),
      ...figures,
    ] as never;
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageGalleryView);
  },
});