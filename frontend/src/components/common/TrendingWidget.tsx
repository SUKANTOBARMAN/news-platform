import HeadlineLink from "@/components/common/HeadlineLink";

import { useTrendingArticles } from "@/hooks/useArticles";

export default function TrendingWidget() {
  const { data: trending, isLoading } = useTrendingArticles(5);

  if (isLoading || !trending || trending.length === 0) return null;

  return (
    <aside className="np-box" aria-label="সর্বাধিক পঠিত">
      <h3 className="np-box-title">সর্বাধিক পঠিত</h3>
      <ol className="np-popular">
        {trending.map((article, index) => (
          <li key={article.id}>
            <span className="np-popular-rank" aria-hidden="true">
              {(index + 1).toLocaleString("bn-BD")}
            </span>
            <HeadlineLink article={article} />
          </li>
        ))}
      </ol>
    </aside>
  );
}
