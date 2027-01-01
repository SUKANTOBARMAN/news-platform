import { useParams } from "react-router-dom";
import "@/pages/public/misc.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { usePage } from "@/hooks/useSettings";

export default function CmsPageView() {
  const { slug } = useParams<{ slug: string }>();
  const { data: page, isLoading, isError } = usePage(slug ?? "");

  if (isLoading) return <Loading />;
  if (isError || !page) return <ErrorMessage message="পেজ পাওয়া যায়নি।" />;

  return (
    <div className="cms-page">
      <h1>{page.title}</h1>
      <div className="cms-page-body">
        {page.content.blocks?.map((block, i) => {
          if (block.type === "heading") return <h3 key={i}>{block.text}</h3>;
          return <p key={i}>{block.text}</p>;
        })}
      </div>
    </div>
  );
}