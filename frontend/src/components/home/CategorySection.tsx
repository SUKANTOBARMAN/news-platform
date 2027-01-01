import { Link } from "react-router-dom";

import { StoryCard, StoryRow } from "@/components/home/StoryCards";
import { useArticles } from "@/hooks/useArticles";
import type { Category } from "@/types";

export type SectionVariant = "feature-left" | "grid" | "feature-right";

interface CategorySectionProps {
  category: Category;
  subcategories: Category[];
  excludeIds: number[];
  variant: SectionVariant;
}

/**
 * একটা ক্যাটাগরির সেকশন। প্যারেন্ট ক্যাটাগরির হলে সাব-ক্যাটাগরির নিউজও আসে
 * (backend-এ ঠিক করা হয়েছে)। নিউজ না থাকলে পুরো সেকশন লুকিয়ে যায়।
 */
export default function CategorySection({ category, subcategories, excludeIds, variant }: CategorySectionProps) {
  const { data } = useArticles(category.slug, 12);
  const items = (data ?? []).filter((a) => !excludeIds.includes(a.id));

  if (items.length === 0) return null;

  const categoryLink = `/category/${category.slug}`;
  const sectionStyle = { "--section-color": category.color_hex ?? "var(--color-accent)" } as React.CSSProperties;

  return (
    <section className="hp-section" style={sectionStyle}>
      <header className="hp-section-header">
        <h2 className="hp-section-title">
          <Link to={categoryLink}>{category.name}</Link>
        </h2>
        <nav className="hp-section-subs">
          {subcategories.map((sub) => (
            <Link key={sub.id} to={`/category/${sub.slug}`} className="hp-sub-chip">
              {sub.name}
            </Link>
          ))}
        </nav>
        <Link to={categoryLink} className="hp-section-more">
          সব খবর →
        </Link>
      </header>

      {variant === "grid" ? (
        <div className="hp-grid">
          {items.slice(0, 4).map((article) => (
            <StoryCard key={article.id} article={article} />
          ))}
        </div>
      ) : (
        <div className={`hp-feature ${variant === "feature-right" ? "hp-feature-right" : ""}`}>
          <div className="hp-feature-main">
            <StoryCard article={items[0]} large />
          </div>
          {items.length > 1 && (
            <div className="hp-feature-side">
              {items.slice(1, 5).map((article) => (
                <StoryRow key={article.id} article={article} />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}