import HeadlineLink from "@/components/common/HeadlineLink";

import type { ArticleListItem } from "@/types";

const timeLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString("bn-BD", { hour: "2-digit", minute: "2-digit", hour12: false });

export default function LatestList({ articles }: { articles: ArticleListItem[] }) {
  if (articles.length === 0) return null;
  return (
    <aside className="np-box" aria-label="সর্বশেষ">
      <h3 className="np-box-title">সর্বশেষ</h3>
      <ul className="np-latest">
        {articles.map((article) => (
          <li key={article.id}>
            {article.published_at && <time className="np-latest-time">{timeLabel(article.published_at)}</time>}
            <HeadlineLink article={article} />
          </li>
        ))}
      </ul>
    </aside>
  );
}
