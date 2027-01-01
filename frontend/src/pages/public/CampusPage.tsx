import { useState } from "react";
import { useNavigate } from "react-router-dom";

import ArticleCard from "@/components/common/ArticleCard";
import ChainedInstitutionDropdown from "@/components/common/ChainedInstitutionDropdown";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useCampusArticles } from "@/hooks/useArticles";
import { useAllInstitutions, useInstitutionTypes } from "@/hooks/useInstitutions";
import "@/pages/home.css";

export default function CampusPage() {
  const navigate = useNavigate();
  const [typeId, setTypeId] = useState(0);
  const [institutionId, setInstitutionId] = useState(0);

  const { data: articles, isLoading, isError } = useCampusArticles(typeId, 30);
  const { data: allInstitutions } = useAllInstitutions();
  const { data: types } = useInstitutionTypes();

  function handleInstitutionSelect(id: number) {
    setInstitutionId(id);
    const institution = allInstitutions?.find((i) => i.id === id);
    if (institution) navigate(`/campus/${institution.slug}`);
  }

  const activeTypeName = types?.find((t) => t.id === typeId)?.name;

  return (
    <div className="category-page">
      <div className="category-page-header">
        <div>
          <h1 className="category-page-title">আমার ক্যাম্পাস</h1>
          <p className="category-description">বিশ্ববিদ্যালয় ও শিক্ষাপ্রতিষ্ঠানের সর্বশেষ খবর।</p>
        </div>
      </div>

      <div className="campus-finder">
        <p className="campus-finder-label">তোমার প্রতিষ্ঠান খুঁজে নাও</p>
        <ChainedInstitutionDropdown
          typeId={typeId}
          institutionId={institutionId}
          onTypeChange={setTypeId}
          onInstitutionChange={handleInstitutionSelect}
        />
        {typeId > 0 && (
          <button type="button" className="link-button campus-clear" onClick={() => setTypeId(0)}>
            ✕ ফিল্টার সরাও
          </button>
        )}
      </div>

      {activeTypeName && <h2 className="section-heading">{activeTypeName}-এর খবর</h2>}

      {isLoading && <Loading />}
      {isError && <ErrorMessage />}

      <div className="magazine-grid">
        {articles?.map((a) => (
          <ArticleCard key={a.id} article={a} />
        ))}
      </div>
      {articles?.length === 0 && (
        <p className="no-articles-msg">
          {typeId ? "এই ধরনের প্রতিষ্ঠানের কোনো খবর এখনো নেই।" : "এখনো কোনো ক্যাম্পাস নিউজ প্রকাশিত হয়নি।"}
        </p>
      )}
    </div>
  );
}