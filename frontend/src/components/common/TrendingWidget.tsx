import { Link } from "react-router-dom";

import { useTrendingArticles } from "@/hooks/useArticles";

export default function TrendingWidget() {
  const { data: trending, isLoading } = useTrendingArticles(5);

  if (isLoading || !trending || trending.length === 0) return null;

  return (
    <aside className="trending-widget">
      <h3 className="trending-widget-title">🔥 সর্বাধিক পঠিত</h3>
      <ol className="trending-list">
        {trending.map((article, index) => (
          <li key={article.id} className="trending-item">
            <span className="trending-rank">{index + 1}</span>
            <div className="trending-item-body">
              <Link to={`/articles/${article.slug}`} className="trending-item-headline">
                {article.headline}
              </Link>
              <span className="trending-item-views">{article.view_count.toLocaleString("bn-BD")} বার পঠিত</span>
            </div>
          </li>
        ))}
      </ol>
    </aside>
  );
}