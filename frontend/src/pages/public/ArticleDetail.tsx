import { useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import "@/pages/public/articleDetail.css";

import ArticleTools from "@/components/common/ArticleTools";
import ReadingProgress from "@/components/common/ReadingProgress";
import RelatedArticles from "@/components/common/RelatedArticles";
import ArticleContentRenderer from "@/components/common/ArticleContentRenderer";
import BookmarkButton from "@/components/common/BookmarkButton";
import { reportManage } from "@/api/manage";
import { useToast } from "@/components/common/UiFeedback";
import CommentForm from "@/components/common/CommentForm";
import ErrorMessage from "@/components/common/ErrorMessage";
import InstitutionBadge from "@/components/common/InstitutionBadge";
import Loading from "@/components/common/Loading";
import PollWidget from "@/components/common/PollWidget";
import ReactionBar from "@/components/common/ReactionBar";
import TrendingWidget from "@/components/common/TrendingWidget";
import ImageLightbox from "@/components/common/ImageLightbox";
import PaywallGate from "@/components/common/PaywallGate";
import { useCurrentUser } from "@/hooks/useAuth";
import { useHeadlineTest } from "@/hooks/useHeadlineTest";
import { useArticleSeo, useSlugRedirect } from "@/hooks/useArticleSeo";
import { useArticle, useComments } from "@/hooks/useArticles";
import { useAddComment, useDeleteComment } from "@/hooks/useEngagement";
import { useCorrections } from "@/hooks/useIntegrity";
import { useArticlePoll } from "@/hooks/usePolls";
import { estimateReadingMinutes, formatDateTime } from "@/lib/utils";

export default function ArticleDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: article, isLoading, isError, error } = useArticle(slug ?? "");
  const { data: comments, refetch: refetchComments } = useComments(slug ?? "");
  const { data: currentUser } = useCurrentUser();
  const { data: corrections } = useCorrections(article?.id ?? 0);
  const { data: articlePoll } = useArticlePoll(article?.id ?? 0);
  const hl = useHeadlineTest(article?.headline ?? "", article?.headline_test, false);

  const [heroOpen, setHeroOpen] = useState(false);

  // @ts-expect-error axios error shape
  const notFound = isError && error?.response?.status === 404;
  const { data: redirect, isFetched: redirectChecked } = useSlugRedirect(slug ?? "", notFound);
  useArticleSeo(slug ?? "", !!article);

  const addCommentMutation = useAddComment(slug ?? "", article?.id ?? 0);
  const deleteCommentMutation = useDeleteComment(slug ?? "");

  const toast = useToast();
  const [reportingId, setReportingId] = useState<number | null>(null);
  async function sendReport(commentId: number, reason: string) {
    try {
      await reportManage.report(commentId, reason);
      toast.success("রিপোর্ট জমা হয়েছে — ধন্যবাদ");
    } catch (e) {
      const d = (e as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      toast.error(typeof d === "string" ? d : "রিপোর্ট করা যায়নি");
    } finally {
      setReportingId(null);
    }
  }

  function handleAddComment(body: string) {
    addCommentMutation.mutate({ body }, { onSuccess: () => refetchComments() });
  }

  function handleDeleteComment(commentId: number) {
    deleteCommentMutation.mutate(commentId, { onSuccess: () => refetchComments() });
  }

  if (isLoading) return <Loading />;

  if (notFound && !redirectChecked) return <Loading />;
  if (redirect?.slug && redirect.slug !== slug) return <Navigate to={`/articles/${redirect.slug}`} replace />;

  if (isError) {
    // @ts-expect-error axios error shape
    const status = error?.response?.status;
    if (status === 402) {
      return (
        <ErrorMessage message="এই আর্টিকেল পড়তে সাবস্ক্রাইব করতে হবে অথবা এই মাসের ফ্রি লিমিট শেষ হয়ে গেছে।" />
      );
    }
    return <ErrorMessage message="আর্টিকেল পাওয়া যায়নি।" />;
  }

  if (!article) return null;

  const significantCorrections = corrections?.filter((c) => c.is_significant) ?? [];
  const readingMinutes = estimateReadingMinutes(article.rich_content);
  const byline = article.custom_byline || "নিজস্ব প্রতিবেদক";

  return (
    <div className="article-detail-layout">
      <ReadingProgress />
      <article className="article-page">
        <header className="article-page-header">
          {article.kicker && <p className="article-kicker">{article.kicker}</p>}
          {article.institution_name && (
            <div className="ad-institution">
              <InstitutionBadge name={article.institution_name} slug={article.institution_slug ?? null} />
            </div>
          )}
          <h1 className="article-headline">{hl.text}</h1>
          {article.sub_headline && <p className="article-subheadline">{article.sub_headline}</p>}
          {article.excerpt && <p className="article-excerpt">{article.excerpt}</p>}

          <div className="article-byline-row">
            <span className="byline-name">{byline}</span>
            {article.location && (
              <>
                <span className="byline-separator">•</span>
                <span className="byline-location">{article.location}</span>
              </>
            )}
            {article.published_at && (
              <>
                <span className="byline-separator">•</span>
                <span>{formatDateTime(article.published_at)}</span>
              </>
            )}
            <span className="byline-separator">•</span>
            <span>{readingMinutes} মিনিট পড়ার সময়</span>
          </div>

          <div className="article-stats-row">
            <span>{article.view_count} বার পঠিত</span>
            <span>{article.comment_count} মন্তব্য</span>
            {currentUser && <BookmarkButton articleId={article.id} />}
          </div>

          <ArticleTools title={article.headline} />
        </header>

        {significantCorrections.length > 0 && (
          <div className="correction-banner">
            <strong>⚠️ সংশোধনী:</strong>
            {significantCorrections.map((c) => (
              <p key={c.id}>
                {c.editor_note}
                {c.original_text && c.corrected_text && (
                  <span className="correction-diff">
                    {" "}
                    ("{c.original_text}" থেকে "{c.corrected_text}" করা হয়েছে)
                  </span>
                )}
                <span className="correction-banner-time"> — {formatDateTime(c.published_at)}</span>
              </p>
            ))}
          </div>
        )}

        {article.featured_image_url && (
          <figure className="article-hero-image">
            <img
              src={article.featured_image_url}
              srcSet={
                article.featured_image_variants
                  ? Object.entries(article.featured_image_variants).map(([w, u]) => `${u} ${w}w`).join(", ")
                  : undefined
              }
              sizes="(max-width: 900px) 100vw, 860px"
              width={article.featured_image_width ?? undefined}
              height={article.featured_image_height ?? undefined}
              alt={article.featured_image_alt ?? article.headline}
              onClick={() => setHeroOpen(true)}
              style={{
                cursor: "zoom-in",
                objectPosition: `${article.featured_image_focal_x ?? 50}% ${article.featured_image_focal_y ?? 50}%`,
              }}
            />
            {(article.featured_image_caption || article.featured_image_credit) && (
              <figcaption>
                {article.featured_image_caption}
                {article.featured_image_credit && <span className="img-credit"> ছবি: {article.featured_image_credit}</span>}
              </figcaption>
            )}
          </figure>
        )}

        {heroOpen && article.featured_image_url && (
          <ImageLightbox
            images={[
              {
                src: article.featured_image_url,
                alt: article.featured_image_alt ?? article.headline,
                caption: article.featured_image_caption ?? "",
                credit: "",
              },
            ]}
            startIndex={0}
            onClose={() => setHeroOpen(false)}
          />
        )}

        <div className="article-body">
          <ArticleContentRenderer content={article.rich_content as never} />
          {article.is_locked && <PaywallGate reason={article.locked_reason} />}
        </div>

        {!article.is_locked && (
          <RelatedArticles articleId={article.id} categoryId={article.primary_category_id} />
        )}

        {articlePoll && <PollWidget poll={articlePoll} />}

        {currentUser && <ReactionBar articleId={article.id} />}

        <section className="comments-section">
          <h3>মন্তব্য ({comments?.length ?? 0})</h3>

          {currentUser ? (
            <CommentForm onSubmit={handleAddComment} isSubmitting={addCommentMutation.isPending} />
          ) : (
            <p className="login-prompt">
              মন্তব্য করতে <a href="/login">লগইন করো</a>
            </p>
          )}

          {comments?.map((comment) => (
            <div key={comment.id} className="comment">
              <p>{comment.body}</p>
              <div className="comment-footer">
                <span className="comment-meta">{formatDateTime(comment.created_at)}</span>
                {currentUser && currentUser.id !== comment.user_id && (
                  reportingId === comment.id ? (
                    <select defaultValue="" onChange={(e) => e.target.value && sendReport(comment.id, e.target.value)} onBlur={() => setReportingId(null)} autoFocus aria-label="রিপোর্টের কারণ">
                      <option value="" disabled>কারণ বাছুন…</option>
                      <option value="abuse">আপত্তিকর</option>
                      <option value="spam">স্প্যাম</option>
                      <option value="misinformation">ভুল তথ্য</option>
                      <option value="other">অন্যান্য</option>
                    </select>
                  ) : (
                    <button className="link-button" onClick={() => setReportingId(comment.id)}>রিপোর্ট</button>
                  )
                )}
                {currentUser?.id === comment.user_id && (
                  <button
                    className="link-button comment-delete"
                    onClick={() => handleDeleteComment(comment.id)}
                    disabled={deleteCommentMutation.isPending}
                  >
                    ডিলিট
                  </button>
                )}
              </div>
            </div>
          ))}

          {comments?.length === 0 && <p className="no-comments">এখনো কোনো মন্তব্য নেই — প্রথম মন্তব্যটা করো!</p>}
        </section>
      </article>
      <aside className="article-detail-sidebar">
        <TrendingWidget />
      </aside>
    </div>
  );
}
