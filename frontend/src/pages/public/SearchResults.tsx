import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import "@/pages/public/misc.css"
import ArticleCard from "@/components/common/ArticleCard";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useSearch } from "@/hooks/useSearch";

export default function SearchResultsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const [inputValue, setInputValue] = useState(initialQuery);

  const { data: results, isLoading, isError } = useSearch(initialQuery);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSearchParams({ q: inputValue });
  }

  return (
    <div>
      <h2>সার্চ</h2>

      <form onSubmit={handleSubmit} className="search-form">
        <input
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="কী খুঁজছো?"
        />
        <button type="submit" className="btn-primary">
          খুঁজো
        </button>
      </form>

      {initialQuery.trim().length > 0 && initialQuery.trim().length < 2 && (
        <p className="admin-hint">সার্চ করতে অন্তত ২টা অক্ষর লেখো।</p>
      )}

      {isLoading && <Loading />}
      {isError && <ErrorMessage />}

      {initialQuery && !isLoading && (
        <p className="search-result-count">"{initialQuery}"-এর জন্য {results?.length ?? 0}টা ফলাফল</p>
      )}

      <div className="article-grid">
        {results?.map((article) => (
          <ArticleCard key={article.id} article={article} />
        ))}
      </div>

      {initialQuery && results?.length === 0 && !isLoading && (
        <p>কোনো ফলাফল পাওয়া যায়নি — অন্য শব্দ দিয়ে চেষ্টা করো।</p>
      )}
    </div>
  );
}