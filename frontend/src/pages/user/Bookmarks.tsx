import { Link } from "react-router-dom";
import "@/pages/public/misc.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useMyBookmarks } from "@/hooks/useEngagement";
import { formatDate } from "@/lib/utils";

export default function BookmarksPage() {
  const { data: bookmarks, isLoading, isError } = useMyBookmarks();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage message="বুকমার্ক দেখতে লগইন করতে হবে।" />;

  return (
    <div>
      <h2>আমার সংরক্ষিত আর্টিকেল</h2>

      {bookmarks?.length === 0 && (
        <p>
          এখনো কোনো আর্টিকেল সংরক্ষণ করোনি। <Link to="/">হোমপেজে ফিরে যাও</Link>
        </p>
      )}

      <div className="bookmarks-list">
        {bookmarks?.map((bookmark) => (
          <div key={bookmark.id} className="bookmark-item">
            <div>
              <span className="bookmark-folder">📁 {bookmark.folder_name}</span>
              <p className="bookmark-date">{formatDate(bookmark.created_at)}-এ সংরক্ষণ করা হয়েছে</p>
              {bookmark.note && <p className="bookmark-note">{bookmark.note}</p>}
            </div>
            {/* নোট: article headline/slug এখানে দেখাতে হলে backend response-এ
                article details যোগ করতে হবে (এখন শুধু article_id আছে) */}
            <span className="bookmark-article-id">আর্টিকেল #{bookmark.article_id}</span>
          </div>
        ))}
      </div>
    </div>
  );
}