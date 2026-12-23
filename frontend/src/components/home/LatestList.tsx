import { Link } from "react-router-dom";

import { timeAgo } from "@/lib/utils";
import type { ArticleListItem } from "@/types";

export default function LatestList({ articles }: { articles: ArticleListItem[] }) {
  if (articles.length === 0) return null;
  return (
    <aside className="hp-latest">
      <h3 className="hp-latest-title">
        <span className="hp-live-dot" /> সর্বশেষ
      </h3>
      <ul className="hp-latest-list">
        {articles.map((article) => (
          <li key={article.id} className="hp-latest-item">
            <Link to={`/articles/${article.slug}`}>{article.headline}</Link>
            {article.published_at && <span className="hp-latest-time">{timeAgo(article.published_at)}</span>}
          </li>
        ))}
      </ul>
    </aside>
  );
}