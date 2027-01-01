import BreakingTicker from "@/components/layout/BreakingTicker";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import TrendingWidget from "@/components/common/TrendingWidget";
import CategorySection, { type SectionVariant } from "@/components/home/CategorySection";
import HomeLead from "@/components/home/HomeLead";
import LatestList from "@/components/home/LatestList";
import { StoryCard, StoryText } from "@/components/home/StoryCards";
import { useArticles } from "@/hooks/useArticles";
import { useAllCategoriesTree } from "@/hooks/useTaxonomy";
import "@/pages/home.css";

const VARIANTS: SectionVariant[] = ["feature-left", "grid", "feature-right"];

export default function HomePage() {
  const { data: articles, isLoading, isError } = useArticles(undefined, 24);
  const { data: categories } = useAllCategoriesTree();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;
  if (!articles || articles.length === 0) {
    return <p className="no-articles-msg">এখনো কোনো আর্টিকেল প্রকাশিত হয়নি।</p>;
  }

  const [lead, ...rest] = articles;
  const leftStories = rest.slice(0, 3);
  const midStories = rest.slice(3, 5);
  // "সর্বশেষ" = সবচেয়ে নতুন ৮টা (API আগেই published_at অনুযায়ী নতুন-আগে সাজায়); ফ্রন্ট পেজের খবরের সাথে মিললেও সমস্যা নেই
  const latest = articles.slice(0, 8);
  const breaking = articles.filter((a) => a.is_breaking).slice(0, 6);
  // ফ্রন্ট পেজে দেখানো নিউজ নিচের সেকশনে আবার আসবে না
  const excludeIds = [lead.id, ...leftStories.map((a) => a.id), ...midStories.map((a) => a.id)];

  const sections = (categories ?? [])
    .filter((c) => c.show_on_homepage)
    .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);

  return (
    <div className="hp-page">
      <BreakingTicker items={breaking} />

      <div className="np-front">
        <section className="np-col np-col-left" aria-label="আরও প্রধান খবর">
          {leftStories.map((article) => (
            <StoryText key={article.id} article={article} />
          ))}
        </section>

        <section className="np-col np-col-center" aria-label="প্রধান খবর">
          <HomeLead article={lead} />
          {midStories.length > 0 && (
            <div className="np-mid">
              {midStories.map((article) => (
                <StoryCard key={article.id} article={article} />
              ))}
            </div>
          )}
        </section>

        <div className="np-col np-col-right">
          <LatestList articles={latest} />
          <TrendingWidget />
        </div>
      </div>

      <div className="hp-layout hp-layout-full">
        <div className="hp-main">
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
                {rest.slice(13).map((article) => (
                  <StoryCard key={article.id} article={article} />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}