import { Link, useParams } from "react-router-dom";

import ArticleCard from "@/components/common/ArticleCard";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useInstitutionArticles } from "@/hooks/useArticles";
import { useInstitution } from "@/hooks/useInstitutions";
import "@/pages/home.css";

export default function InstitutionDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: institution } = useInstitution(slug ?? "");
  const { data: articles, isLoading, isError } = useInstitutionArticles(slug ?? "");

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="category-page">
      <div className="category-page-header">
        <div>
          <nav className="category-breadcrumb">
            <Link to="/campus">আমার ক্যাম্পাস</Link>
            <span>›</span>
          </nav>
          <h1 className="category-page-title">{institution?.name ?? "প্রতিষ্ঠান"}</h1>
          {institution?.district && <p className="category-description">{institution.district}</p>}
        </div>
      </div>
      <div className="magazine-grid">
        {articles?.map((a) => (
          <ArticleCard key={a.id} article={a} />
        ))}
      </div>
      {articles?.length === 0 && <p className="no-articles-msg">এই প্রতিষ্ঠানের এখনো কোনো খবর নেই।</p>}
    </div>
  );
}