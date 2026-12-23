import { Link } from "react-router-dom";

import { timeAgo } from "@/lib/utils";
import type { ArticleListItem } from "@/types";

export default function HomeLead({ article }: { article: ArticleListItem }) {
  return (
    <article>
      <Link to={`/articles/${article.slug}`} className="hp-lead-link">
        {article.featured_image_url ? (
          <img
            src={article.featured_image_url}
            alt={article.featured_image_alt ?? ""}
            className="hp-lead-img"
          />
        ) : (
          <div className="hp-lead-placeholder" />
        )}
        <div className="hp-lead-overlay">
          {article.is_breaking && <span className="badge-breaking">ব্রেকিং নিউজ</span>}
          {article.kicker && <span className="hp-lead-kicker">{article.kicker}</span>}
          <h1 className="hp-lead-headline">{article.headline}</h1>
          {article.sub_headline && <p className="hp-lead-sub">{article.sub_headline}</p>}
          {article.published_at && <span className="hp-lead-time">{timeAgo(article.published_at)}</span>}
        </div>
      </Link>
    </article>
  );
}