import { useParams } from "react-router-dom";

import ArticleContentRenderer from "@/components/common/ArticleContentRenderer";
import { useEditorialArticle } from "@/hooks/useEditorialArticles";
import { finalContent } from "@/lib/printContent";
import { formatDate } from "@/lib/utils";
import "@/pages/editorial/articlePrint.css";

/** প্রিন্ট-বান্ধব লেআউট। ব্রাউজারের প্রিন্ট ডায়ালগে "PDF হিসেবে সংরক্ষণ" বেছে নিলে বাংলা সঠিক আকারে PDF হয়। */
export default function ArticlePrintPage() {
  const { articleId } = useParams();
  const { data: a, isLoading, isError } = useEditorialArticle(Number(articleId));

  if (isLoading) return <p className="print-msg">লোড হচ্ছে…</p>;
  if (isError || !a) return <p className="print-msg">লেখাটি খোলা যায়নি।</p>;

  return (
    <div className="print-overlay">
      <div className="print-bar">
        <button type="button" onClick={() => window.print()}>🖨 প্রিন্ট / PDF সংরক্ষণ</button>
        <button type="button" onClick={() => window.history.back()}>← ফিরে যান</button>
        <span className="muted">প্রিন্ট ডায়ালগে গন্তব্য "PDF হিসেবে সংরক্ষণ" বাছুন</span>
      </div>
      <article className="print-sheet">
        {a.kicker && <p className="ps-kicker">{a.kicker}</p>}
        <h1 className="ps-headline">{a.headline}</h1>
        {a.sub_headline && <p className="ps-sub">{a.sub_headline}</p>}
        <p className="ps-meta">
          {[a.custom_byline, a.location, a.published_at ? formatDate(a.published_at) : "খসড়া"].filter(Boolean).join(" · ")}
        </p>
        <ArticleContentRenderer content={finalContent(a.rich_content) as never} />
      </article>
    </div>
  );
}
