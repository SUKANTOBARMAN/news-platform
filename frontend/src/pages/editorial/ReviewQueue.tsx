import { Link } from "react-router-dom";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useEditorialArticlesList } from "@/hooks/useEditorialArticles";
import { formatDateTime } from "@/lib/utils";

const STATUS_LABELS: Record<string, string> = {
  in_review: "রিভিউতে",
  fact_checking: "ফ্যাক্ট-চেকিং",
  approved: "অনুমোদিত",
};

/**
 * এটাই "কে রিভিউ করবে" প্রশ্নের উত্তর -- এডিটর/অ্যাডমিন এখানে এসে
 * journalist-দের জমা দেওয়া সব আর্টিকেল দেখতে পাবে, ক্লিক করলে সরাসরি
 * ArticleWorkspace-এ (একই এডিটর যা journalist ব্যবহার করে) খুলবে, যেখানে
 * সম্পূর্ণ এডিট করা যাবে (RichTextEditor, headline, ট্যাগ, সবকিছু) এবং
 * তারপর "পাবলিশ করো" বাটন (যা শুধু non-journalist-দের দেখা যায়) দিয়ে
 * প্রকাশ করা যাবে।
 */
export default function ReviewQueuePage() {
  const { data: articles, isLoading, isError } = useEditorialArticlesList("in_review");

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>রিভিউ কিউ</h2>
      <p className="page-description">
        সাংবাদিকদের জমা দেওয়া আর্টিকেল যেগুলো এডিট ও পাবলিশের অপেক্ষায় আছে।
      </p>

      <table className="admin-table">
        <thead>
          <tr>
            <th>শিরোনাম</th>
            <th>বিভাগ</th>
            <th>জমা দেওয়া হয়েছে</th>
            <th>স্ট্যাটাস</th>
            <th>অ্যাকশন</th>
          </tr>
        </thead>
        <tbody>
          {articles?.map((article) => (
            <tr key={article.id}>
              <td>{article.headline}</td>
              <td>{article.primary_category_id}</td>
              <td>{article.published_at ? formatDateTime(article.published_at) : "—"}</td>
              <td>
                <span className={`status-badge status-${article.status}`}>
                  {STATUS_LABELS[article.status] ?? article.status}
                </span>
              </td>
              <td>
                <Link to={`/editorial/articles/${article.id}`} className="btn-secondary">
                  রিভিউ করো →
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {articles?.length === 0 && <p className="disabled-hint">এখন কোনো আর্টিকেল রিভিউয়ের অপেক্ষায় নেই।</p>}
    </div>
  );
}