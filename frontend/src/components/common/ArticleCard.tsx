import { Link } from "react-router-dom";

import { formatDate } from "@/lib/utils";
import type { ArticleListItem } from "@/types";
import InstitutionBadge from "@/components/common/InstitutionBadge";
import { useHeadlineTest } from "@/hooks/useHeadlineTest";

interface ArticleCardProps {
  article: ArticleListItem;
  variant?: "default" | "compact" | "text-only";
}

export default function ArticleCard({ article, variant = "default" }: ArticleCardProps) {
  const hl = useHeadlineTest(article.headline, article.headline_test);
  if (variant === "text-only") {
    return (
      <article className="article-card article-card-text-only">
        {article.is_breaking && <span className="badge-breaking">ব্রেকিং</span>}
        <h4 ref={hl.ref as React.RefObject<HTMLHeadingElement>}>
          <Link to={`/articles/${article.slug}`} onClick={hl.onClick}>{hl.text}</Link>
        </h4>
        <div className="article-meta">
          {article.published_at && <span>{formatDate(article.published_at)}</span>}
        </div>
      </article>
    );
  }

  return (
    <article className={`article-card ${variant === "compact" ? "article-card-compact" : ""}`}>
      <Link to={`/articles/${article.slug}`} className="article-card-image-link">
        {article.featured_image_url ? (
          <img src={article.featured_image_url} alt={article.featured_image_alt ?? ""} className="article-card-image" />
        ) : (
          <div className="article-card-image-placeholder" />
        )}
        {article.is_breaking && <span className="badge-breaking article-card-badge">ব্রেকিং</span>}
      </Link>

      <div className="article-card-body">
        <InstitutionBadge name={article.institution_name} slug={article.institution_slug} />
        {article.kicker && <p className="kicker">{article.kicker}</p>}
        <h3 ref={hl.ref as React.RefObject<HTMLHeadingElement>}>
          <Link to={`/articles/${article.slug}`} onClick={hl.onClick}>{hl.text}</Link>
        </h3>
        {article.sub_headline && variant === "default" && (
          <p className="article-card-subheadline">{article.sub_headline}</p>
        )}
        <div className="article-meta">
          {article.published_at && <span>{formatDate(article.published_at)}</span>}
          <span>{article.view_count} পঠিত</span>
        </div>
      </div>
    </article>
  );
}