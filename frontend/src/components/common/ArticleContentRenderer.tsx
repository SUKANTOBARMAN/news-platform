import { useEffect, useRef, useState } from "react";
import { generateHTML } from "@tiptap/core";
import type { JSONContent } from "@tiptap/react";

import { activateEmbedCard } from "@/lib/embedUrl";
import "@/components/editor/embed.css";
import ImageLightbox, { type LightboxImage } from "@/components/common/ImageLightbox";
import { getReadOnlyExtensions } from "@/components/editor/extensions/editorExtensions";
import "@/components/common/gallery.css";
import "@/components/editor/richContent.css";

interface ArticleContentRendererProps {
  content: JSONContent | null;
}

interface LightboxState {
  images: LightboxImage[];
  startIndex: number;
}

/** একটা <figure> থেকে লাইটবক্সের ডেটা পড়ে (গ্যালারি আইটেম ও একক ছবি -- দুই ধরনই) */
function readFigure(figure: HTMLElement): LightboxImage {
  const img = figure.querySelector("img");
  const figcaption = figure.querySelector("figcaption");
  return {
    src: img?.src ?? "",
    alt: img?.alt ?? "",
    caption: figure.dataset.caption ?? figcaption?.getAttribute("data-caption") ?? "",
    credit: figure.dataset.credit ?? figcaption?.getAttribute("data-credit") ?? "",
  };
}

export default function ArticleContentRenderer({ content }: ArticleContentRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    function handleClick(e: MouseEvent) {
      const target = e.target as HTMLElement;
      // সোশ্যাল এমবেড: "দেখুন" চাপলে তবেই লোড (তার আগে কোনো তৃতীয় পক্ষের স্ক্রিপ্ট নয়)
      if (target.closest("button.embed-load")) {
        const card = target.closest<HTMLElement>('[data-type="social-embed"]');
        if (card) { activateEmbedCard(card); return; }
      }
      if (target.tagName !== "IMG") return;

      const figure = target.closest("figure") as HTMLElement | null;
      if (!figure) return;

      // গ্যালারির ছবি: ওই গ্যালারির সব ছবি (লুকানোগুলোসহ) নিয়ে, ক্লিক করা ছবি থেকে শুরু
      const gallery = figure.closest(".gallery-mosaic");
      if (gallery) {
        const figures = Array.from(gallery.querySelectorAll<HTMLElement>("figure.gallery-mosaic-item"));
        setLightbox({ images: figures.map(readFigure), startIndex: Math.max(0, figures.indexOf(figure)) });
        return;
      }

      // একক ইনলাইন ছবি
      if (figure.matches('figure[data-type="article-image"]')) {
        setLightbox({ images: [readFigure(figure)], startIndex: 0 });
      }
    }

    container.addEventListener("click", handleClick);
    return () => container.removeEventListener("click", handleClick);
  }, [content]);

  if (!content) return null;

  let html = "";
  try {
    html = generateHTML(content, getReadOnlyExtensions());
  } catch {
    return null;
  }

  return (
    <>
      <div ref={containerRef} className="article-rich-content" dangerouslySetInnerHTML={{ __html: html }} />
      {lightbox && (
        <ImageLightbox
          images={lightbox.images}
          startIndex={lightbox.startIndex}
          onClose={() => setLightbox(null)}
        />
      )}
    </>
  );
}