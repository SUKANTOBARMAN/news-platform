import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

import "@/components/common/lightbox.css";

export interface LightboxImage {
  src: string;
  alt: string;
  caption: string;
  credit: string;
}

interface ImageLightboxProps {
  images: LightboxImage[];
  startIndex: number;
  onClose: () => void;
}

const SWIPE_THRESHOLD_PX = 50;

export default function ImageLightbox({ images, startIndex, onClose }: ImageLightboxProps) {
  const [index, setIndex] = useState(startIndex);
  const touchStartX = useRef<number | null>(null);

  const total = images.length;
  const hasMultiple = total > 1;
  const current = images[index];

  const goPrev = useCallback(() => setIndex((i) => (i - 1 + total) % total), [total]);
  const goNext = useCallback(() => setIndex((i) => (i + 1) % total), [total]);

  // কীবোর্ড নেভিগেশন + পেছনের পেজ স্ক্রল লক
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (hasMultiple && e.key === "ArrowLeft") goPrev();
      if (hasMultiple && e.key === "ArrowRight") goNext();
    }
    window.addEventListener("keydown", handleKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [goPrev, goNext, onClose, hasMultiple]);

  // পাশের ছবি দুটো আগে থেকে লোড করে রাখা, যাতে তীর চাপলে ঝলক না লাগে
  useEffect(() => {
    if (!hasMultiple) return;
    [index - 1, index + 1].forEach((i) => {
      const preload = new Image();
      preload.src = images[(i + total) % total].src;
    });
  }, [index, images, total, hasMultiple]);

  // সক্রিয় থাম্বনেইল স্ট্রিপে দৃশ্যমান রাখা
  useEffect(() => {
    document
      .querySelector(".lb-thumb-active")
      ?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [index]);

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0].clientX;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null || !hasMultiple) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (deltaX > SWIPE_THRESHOLD_PX) goPrev();
    else if (deltaX < -SWIPE_THRESHOLD_PX) goNext();
  }

  return (
    <div className="lb-overlay" role="dialog" aria-modal="true" aria-label="ছবি দেখুন">
      <div className="lb-topbar">
        <span className="lb-counter">
          {hasMultiple
            ? `${(index + 1).toLocaleString("bn-BD")} / ${total.toLocaleString("bn-BD")}`
            : ""}
        </span>
        <button type="button" className="lb-close" onClick={onClose} aria-label="বন্ধ করো">
          <X size={22} />
        </button>
      </div>

      <div
        className="lb-stage"
        onClick={(e) => e.target === e.currentTarget && onClose()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {hasMultiple && (
          <button type="button" className="lb-nav lb-nav-prev" onClick={goPrev} aria-label="আগের ছবি">
            <ChevronLeft size={28} />
          </button>
        )}

        <img key={current.src} src={current.src} alt={current.alt} className="lb-image" draggable={false} />

        {hasMultiple && (
          <button type="button" className="lb-nav lb-nav-next" onClick={goNext} aria-label="পরের ছবি">
            <ChevronRight size={28} />
          </button>
        )}
      </div>

      {(current.caption || current.credit) && (
        <div className="lb-caption-bar">
          {current.caption && <p className="lb-caption-text">{current.caption}</p>}
          {current.credit && <span className="lb-credit">ছবি: {current.credit}</span>}
        </div>
      )}

      {hasMultiple && (
        <div className="lb-thumbs">
          {images.map((img, i) => (
            <button
              key={`${img.src}-${i}`}
              type="button"
              className={`lb-thumb ${i === index ? "lb-thumb-active" : ""}`}
              onClick={() => setIndex(i)}
              aria-label={`ছবি ${(i + 1).toLocaleString("bn-BD")}`}
            >
              <img src={img.src} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}