import HeadlineLink from "@/components/common/HeadlineLink";
import { Link } from "react-router-dom";

import { timeAgo } from "@/lib/utils";
import type { ArticleListItem } from "@/types";
import InstitutionBadge from "@/components/common/InstitutionBadge";

export function StoryCard({ article, large = false }: { article: ArticleListItem; large?: boolean }) {
  return (
    <article className={`hp-card ${large ? "hp-card-large" : ""}`}>
      <Link to={`/articles/${article.slug}`} className="hp-card-media">
        {article.featured_image_url ? (
          <img src={article.featured_image_url} alt={article.featured_image_alt ?? ""} loading="lazy" />
        ) : (
          <div className="hp-card-placeholder" />
        )}
        {article.is_breaking && <span className="badge-breaking hp-card-badge">ব্রেকিং</span>}
      </Link>
      <div className="hp-card-body">
        <InstitutionBadge name={article.institution_name} slug={article.institution_slug} />
        {article.kicker && <p className="kicker">{article.kicker}</p>}
        <h3 className="hp-card-headline">
          <HeadlineLink article={article} />
        </h3>
        {large && article.sub_headline && <p className="hp-card-sub">{article.sub_headline}</p>}
        {article.published_at && <span className="hp-card-time">{timeAgo(article.published_at)}</span>}
      </div>
    </article>
  );
}

export function StoryRow({ article }: { article: ArticleListItem }) {
  return (
    <article className="hp-row">
      <Link to={`/articles/${article.slug}`} className="hp-row-thumb">
        {article.featured_image_url ? (
          <img src={article.featured_image_url} alt={article.featured_image_alt ?? ""} loading="lazy" />
        ) : (
          <div className="hp-card-placeholder" />
        )}
      </Link>
      <div>
        <h4 className="hp-row-headline">
          <HeadlineLink article={article} />
        </h4>
        {article.published_at && <span className="hp-card-time">{timeAgo(article.published_at)}</span>}
      </div>
    </article>
  );
}

/** বাম কলামের টেক্সট-ভিত্তিক সাবলিড: kicker + হেডলাইন + ছোট ভূমিকা */
export function StoryText({ article }: { article: ArticleListItem }) {
  return (
    <article className="np-text-story">
      {article.kicker && <p className="np-kicker">{article.kicker}</p>}
      <h3 className="np-text-headline">
        <HeadlineLink article={article} />
      </h3>
      {(article.sub_headline || article.excerpt) && (
        <p className="np-text-dek">{article.sub_headline ?? article.excerpt}</p>
      )}
    </article>
  );
}
