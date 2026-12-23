import { useToggleBookmark } from "@/hooks/useEngagement";

interface BookmarkButtonProps {
  articleId: number;
}

export default function BookmarkButton({ articleId }: BookmarkButtonProps) {
  const { isBookmarked, toggle, isPending } = useToggleBookmark(articleId);

  return (
    <button
      className={`bookmark-button ${isBookmarked ? "bookmark-active" : ""}`}
      onClick={() => toggle()}
      disabled={isPending}
    >
      {isBookmarked ? "🔖 সংরক্ষিত" : "🔖 সংরক্ষণ করো"}
    </button>
  );
}