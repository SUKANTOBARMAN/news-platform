import { useState } from "react";
import { Link } from "react-router-dom";
import "@/pages/public/misc.css"
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useClassifiedAds, useClassifiedCategories } from "@/hooks/useClassifieds";
import { formatDate, formatPrice } from "@/lib/utils";

export default function ClassifiedsListPage() {
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const { data: categories } = useClassifiedCategories();
  const { data: ads, isLoading, isError } = useClassifiedAds(categoryId);

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div>
      <div className="admin-index-header">
        <h2>শ্রেণীবদ্ধ বিজ্ঞাপন</h2>
        <Link to="/classifieds/new" className="btn-primary">
          + বিজ্ঞাপন দাও
        </Link>
      </div>

      <div className="filter-tabs">
        <button
          className={`filter-tab ${categoryId === undefined ? "filter-tab-active" : ""}`}
          onClick={() => setCategoryId(undefined)}
        >
          সব
        </button>
        {categories?.map((cat) => (
          <button
            key={cat.id}
            className={`filter-tab ${categoryId === cat.id ? "filter-tab-active" : ""}`}
            onClick={() => setCategoryId(cat.id)}
          >
            {cat.name}
          </button>
        ))}
      </div>

      <div className="classifieds-grid">
        {ads?.map((ad) => (
          <Link key={ad.id} to={`/classifieds/${ad.id}`} className="classified-card">
            {ad.cover_image_url && <img className="cover-img" src={ad.cover_image_url} alt="" loading="lazy" />}
            <h3>{ad.title}</h3>
            {ad.price !== null && <p className="classified-price">{formatPrice(ad.price)}</p>}
            {ad.location && <p className="classified-location">{ad.location}</p>}
            <p className="classified-date">{formatDate(ad.created_at)}</p>
          </Link>
        ))}
      </div>

      {ads?.length === 0 && <EmptyState title="এই ক্যাটাগরিতে কোনো বিজ্ঞাপন নেই" hint="অন্য ক্যাটাগরি বেছে দেখুন, অথবা নিজের বিজ্ঞাপন দিন।" actionTo="/classifieds/new" actionLabel="+ বিজ্ঞাপন দাও" />}
    </div>
  );
}