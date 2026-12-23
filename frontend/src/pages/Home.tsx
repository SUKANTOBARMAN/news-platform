import { Link } from "react-router-dom";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import TrendingWidget from "@/components/common/TrendingWidget";
import CategorySection, { type SectionVariant } from "@/components/home/CategorySection";
import HomeLead from "@/components/home/HomeLead";
import LatestList from "@/components/home/LatestList";
import { StoryCard } from "@/components/home/StoryCards";
import { useArticles } from "@/hooks/useArticles";
import { useAllCategoriesTree } from "@/hooks/useTaxonomy";
import "@/pages/home.css";

const VARIANTS: SectionVariant[] = ["feature-left", "grid", "feature-right"];

export default function HomePage() {
  const { data: articles, isLoading, isError } = useArticles(undefined, 14);
  const { data: categories } = useAllCategoriesTree();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;
  if (!articles || articles.length === 0) {
    return <p className="no-articles-msg">এখনো কোনো আর্টিকেল প্রকাশিত হয়নি।</p>;
  }

  const [lead, ...rest] = articles;
  const subLeads = rest.slice(0, 3);
  const latest = rest.slice(3, 11);
  const breaking = articles.filter((a) => a.is_breaking).slice(0, 3);
  // লিড ও সাব-লিডের নিউজ নিচের সেকশনে আবার আসবে না
  const excludeIds = [lead.id, ...subLeads.map((a) => a.id)];

  const sections = (categories ?? [])
    .filter((c) => c.show_on_homepage)
    .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);

  return (
    <div className="hp-page">
      {breaking.length > 0 && (
        <div className="hp-breaking">
          <span className="hp-breaking-label">ব্রেকিং</span>
          <div className="hp-breaking-items">
            {breaking.map((a) => (
              <Link key={a.id} to={`/articles/${a.slug}`}>
                {a.headline}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="hp-layout">
        <div className="hp-main">
          <HomeLead article={lead} />

          {subLeads.length > 0 && (
            <div className="hp-subleads">
              {subLeads.map((article) => (
                <StoryCard key={article.id} article={article} />
              ))}
            </div>
          )}

          {sections.length > 0 ? (
            sections.map((category, index) => (
              <CategorySection
                key={category.id}
                category={category}
                subcategories={(categories ?? []).filter((c) => c.parent_id === category.id)}
                excludeIds={excludeIds}
                variant={VARIANTS[index % VARIANTS.length]}
              />
            ))
          ) : (
            // কোনো ক্যাটাগরি "হোমপেজে দেখাও" করা না থাকলে বাকি নিউজ সাধারণ গ্রিডে
            <section className="hp-section">
              <header className="hp-section-header">
                <h2 className="hp-section-title">আরও খবর</h2>
              </header>
              <div className="hp-grid">
                {rest.slice(3).map((article) => (
                  <StoryCard key={article.id} article={article} />
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="hp-sidebar">
          <LatestList articles={latest} />
          <TrendingWidget />
        </div>
      </div>
    </div>
  );
}