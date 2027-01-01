import { useParams } from "react-router-dom";
import "@/pages/public/misc.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useClassifiedAd } from "@/hooks/useClassifieds";
import { formatDate, formatPrice } from "@/lib/utils";

export default function ClassifiedDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: ad, isLoading, isError } = useClassifiedAd(Number(id));

  if (isLoading) return <Loading />;
  if (isError || !ad) return <ErrorMessage message="বিজ্ঞাপন পাওয়া যায়নি।" />;

  return (
    <div className="classified-detail">
      {ad.cover_image_url && <img className="cover-img" src={ad.cover_image_url} alt="" />}
      <h1>{ad.title}</h1>
      {ad.price !== null && <p className="classified-price-large">{formatPrice(ad.price)}</p>}
      {ad.location && <p className="classified-location">{ad.location}</p>}
      <p className="classified-description">{ad.description}</p>
      <div className="classified-meta">
        <span>{formatDate(ad.created_at)}-এ পোস্ট করা হয়েছে</span>
        <span>{ad.views_count} বার দেখা হয়েছে</span>
      </div>
    </div>
  );
}