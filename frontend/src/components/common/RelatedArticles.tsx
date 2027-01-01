import HeadlineLink from "@/components/common/HeadlineLink";
import { Link } from "react-router-dom";

import { useArticles } from "@/hooks/useArticles";
import { useAllCategoriesTree } from "@/hooks/useTaxonomy";
import { timeAgo } from "@/lib/utils";

interface Props {
  articleId: number;
  categoryId: number;
}

/** একই বিভাগের আরও খবর */
export default function RelatedArticles({ articleId, categoryId }: Props) {
  const { data: categories } = useAllCategoriesTree();
  const category = categories?.find((c) => c.id === categoryId);
  const { data } = useArticles(category?.slug, 7);

  const items = (data ?? []).filter((a) => a.id !== articleId).slice(0, 4);
  if (!category || items.length === 0) return null;

  return (
    <section className="np-related" aria-label="আরও পড়ুন">
      <h2 className="np-related-title">
        আরও পড়ুন <span>· {category.name}</span>
      </h2>
      <div className="np-related-grid">
        {items.map((a) => (
          <article key={a.id}>
            {a.featured_image_url && (
              <Link to={`/articles/${a.slug}`} className="np-related-media">
                <img src={a.featured_image_url} alt={a.featured_image_alt ?? ""} loading="lazy" />
              </Link>
            )}
            <h3>
              <HeadlineLink article={a} />
            </h3>
            {a.published_at && <span className="np-meta">{timeAgo(a.published_at)}</span>}
          </article>
        ))}
      </div>
    </section>
  );
}
