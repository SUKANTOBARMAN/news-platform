import { Link } from "react-router-dom";

import type { ArticleListItem } from "@/types";

/** ব্রেকিং খবরের চলমান টিকার (prefers-reduced-motion থাকলে CSS-এ থেমে যায়) */
export default function BreakingTicker({ items }: { items: ArticleListItem[] }) {
  if (items.length === 0) return null;
  // ফাঁকা না রেখে অবিরাম চলার জন্য তালিকা দু'বার
  const loop = [...items, ...items];
  return (
    <div className="np-ticker" role="region" aria-label="ব্রেকিং নিউজ">
      <span className="np-ticker-label">ব্রেকিং</span>
      <div className="np-ticker-viewport">
        <div className="np-ticker-track">
          {loop.map((a, i) => (
            <Link key={`${a.id}-${i}`} to={`/articles/${a.slug}`} aria-hidden={i >= items.length ? true : undefined} tabIndex={i >= items.length ? -1 : undefined}>
              {a.headline}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
