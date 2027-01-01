import { Link, useParams } from "react-router-dom";

import ArticleCard from "@/components/common/ArticleCard";
import ErrorMessage from "@/components/common/ErrorMessage";
import FollowButton from "@/components/common/FollowButton";
import Loading from "@/components/common/Loading";
import { useCurrentUser } from "@/hooks/useAuth";
import { useArticles } from "@/hooks/useArticles";
import { useAllCategoriesTree, useCategory } from "@/hooks/useTaxonomy";
import "@/pages/home.css";

export default function CategoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: category } = useCategory(slug ?? "");
  const { data: allCategories } = useAllCategoriesTree();
  const { data: articles, isLoading, isError } = useArticles(slug, 40);
  const { data: currentUser } = useCurrentUser();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  const parent = allCategories?.find((c) => c.id === category?.parent_id);
  const children = allCategories?.filter((c) => c.parent_id === category?.id) ?? [];

  return (
    <div className="category-page">
      <div className="category-page-header">
        <div>
          {parent && (
            <nav className="category-breadcrumb">
              <Link to={`/category/${parent.slug}`}>{parent.name}</Link>
              <span>›</span>
            </nav>
          )}
          <h1 className="category-page-title">{category?.name ?? "ক্যাটাগরি"}</h1>
          {category?.description && <p className="category-description">{category.description}</p>}

          {children.length > 0 && (
            <div className="category-subchips">
              <span className="category-subchips-label">উপ-বিভাগ:</span>
              {children.map((sub) => (
                <Link key={sub.id} to={`/category/${sub.slug}`} className="hp-sub-chip">
                  {sub.name}
                </Link>
              ))}
            </div>
          )}
        </div>
        {currentUser && category && (
          <FollowButton followableType="Category" followableId={category.id} followableName={category.name} />
        )}
      </div>

      {articles && articles.length === 0 && <p className="no-articles-msg">এই ক্যাটাগরিতে এখনো কোনো আর্টিকেল নেই।</p>}

      <div className="magazine-grid">
        {articles?.map((article) => (
          <ArticleCard key={article.id} article={article} />
        ))}
      </div>
    </div>
  );
}