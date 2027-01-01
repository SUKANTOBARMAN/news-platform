import { Link } from "react-router-dom";

import { useHeadlineTest } from "@/hooks/useHeadlineTest";
import type { ArticleListItem } from "@/types";

/** আর্টিকেলের শিরোনাম-লিংক; চলমান A/B পরীক্ষা থাকলে বাছা বিকল্প দেখায় ও দেখা/ক্লিক গোনে। */
export default function HeadlineLink({ article }: { article: Pick<ArticleListItem, "slug" | "headline" | "headline_test"> }) {
  const hl = useHeadlineTest(article.headline, article.headline_test);
  return (
    <Link ref={hl.ref as React.Ref<HTMLAnchorElement>} to={`/articles/${article.slug}`} onClick={hl.onClick}>{hl.text}</Link>
  );
}
