import HeadlineLink from "@/components/common/HeadlineLink";
import { Link } from "react-router-dom";

import { timeAgo } from "@/lib/utils";
import type { ArticleListItem } from "@/types";

/** ফ্রন্ট পেজের লিড স্টোরি: ছবি ওপরে, হেডলাইন নিচে (ছবি না থাকলেও ভাঙে না) */
export default function HomeLead({ article }: { article: ArticleListItem }) {
  const byline = article.custom_byline;
  return (
    <article className="np-lead">
      {article.featured_image_url && (
        <Link to={`/articles/${article.slug}`} className="np-lead-media">
          <img src={article.featured_image_url} alt={article.featured_image_alt ?? ""} />
        </Link>
      )}
      {article.kicker && <p className="np-kicker">{article.kicker}</p>}
      <h1 className="np-lead-headline">
        <HeadlineLink article={article} />
      </h1>
      {(article.sub_headline || article.excerpt) && (
        <p className="np-lead-dek">{article.sub_headline ?? article.excerpt}</p>
      )}
      <p className="np-meta">
        {byline && <span>{byline}</span>}
        {article.published_at && <time dateTime={article.published_at}>{timeAgo(article.published_at)}</time>}
      </p>
    </article>
  );
}
