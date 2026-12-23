import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import type { JSONContent } from "@tiptap/react";

import { createArticle, updateArticleMeta } from "@/api/articles";
import CorrectionsPanel from "@/components/common/CorrectionsPanel";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import SocialPostPanel from "@/components/common/SocialPostPanel";
import SyndicationPanel from "@/components/common/SyndicationPanel";
import CategorizationFields from "@/components/editor/CategorizationFields";
import CoAuthorsPanel from "@/components/editor/CoAuthorsPanel";
import EditorialLockBanner from "@/components/editor/EditorialLockBanner";
import EmbargoPanel from "@/components/common/EmbargoPanel";
import HeaderMetaFields from "@/components/editor/HeaderMetaFields";
import PublishingSidebar from "@/components/editor/PublishingSidebar";
import RelatedArticlesPanel from "@/components/editor/RelatedArticlesPanel";
import RichTextEditor from "@/components/editor/RichTextEditor";
import SidebarAccordionSection from "@/components/editor/SidebarAccordionSection";
import TranslationPanel from "@/components/common/TranslationPanel";
import VersionHistoryPanel from "@/components/editor/VersionHistoryPanel";
import WorkflowStatusPanel from "@/components/editor/WorkflowStatusPanel";
import { useDebouncedCallback } from "@/hooks/useDebounce";
import { useCurrentUser } from "@/hooks/useAuth";
import { useEditorialArticle, usePublishArticle } from "@/hooks/useEditorialArticles";
import { useCategories } from "@/hooks/useTaxonomy";
import type { Article } from "@/types";
import "@/pages/editorial/workspace.css";

export default function ArticleWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const articleId = id ? Number(id) : null;

  if (articleId) return <ExistingArticleWorkspace articleId={articleId} />;
  return <NewArticleWorkspace />;
}

function NewArticleWorkspace() {
  const { data: categories } = useCategories();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [headline, setHeadline] = useState("");
  const [kicker, setKicker] = useState("");
  const [subHeadline, setSubHeadline] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [categoryId, setCategoryId] = useState(0);
  const [isCreating, setIsCreating] = useState(false);

  function handleHeadlineChange(value: string) {
    setHeadline(value);
    if (!slugTouched) {
      setSlug(value.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-"));
    }
  }

  const debouncedAutoCreate = useDebouncedCallback(async () => {
    if (!headline.trim() || !slug.trim() || !categoryId || isCreating) return;
    setIsCreating(true);
    try {
      const article = await createArticle({
        headline,
        kicker: kicker || undefined,
        sub_headline: subHeadline || undefined,
        slug,
        primary_category_id: categoryId,
      });
      queryClient.setQueryData(["editorialArticle", article.id], article);
      navigate(`/editorial/articles/${article.id}`, { replace: true });
    } catch {
      setIsCreating(false);
    }
  }, 800);

  useEffect(() => {
    if (headline.trim() && slug.trim() && categoryId) debouncedAutoCreate();
  }, [headline, slug, categoryId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (categories && categories.length > 0 && categoryId === 0) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  return (
    <div className="article-workspace">
      <div className="workspace-header-bar">
        <span className="status-badge status-draft">নতুন খসড়া</span>
        {isCreating && <span className="ws-inline-status">প্রস্তুত হচ্ছে...</span>}
      </div>

      <div className="workspace-main-layout">
        <div className="workspace-content-column">
          <div className="workspace-section header-meta-section">
            <input value={kicker} onChange={(e) => setKicker(e.target.value)} placeholder="কিকার (যেমন: এক্সক্লুসিভ, জাতীয়)" className="kicker-input" />
            <textarea value={headline} onChange={(e) => handleHeadlineChange(e.target.value)} placeholder="শিরোনাম লেখা শুরু করো..." className="headline-input" rows={2} autoFocus />
            <textarea value={subHeadline} onChange={(e) => setSubHeadline(e.target.value)} placeholder="উপ-শিরোনাম (ঐচ্ছিক)" className="subheadline-input" rows={1} />
            <div className="slug-display">
              <span>/articles/</span>
              <input value={slug} onChange={(e) => { setSlug(e.target.value); setSlugTouched(true); }} className="slug-inline-input" />
            </div>
          </div>

          <div className="workspace-section">
            <p className="ws-field-label">বিভাগ</p>
            <select className="ws-select" value={categoryId} onChange={(e) => setCategoryId(Number(e.target.value))}>
              <option value={0}>-- বেছে নাও --</option>
              {categories?.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>

          <div className="workspace-section workspace-section-disabled">
            <p className="ws-field-label">সংবাদের মূল অংশ</p>
            <p className="disabled-hint">উপরের তথ্য দিলেই এখানে লেখা শুরু করতে পারবে।</p>
          </div>
        </div>

        <div className="workspace-sidebar-column">
          <div className="workspace-panel">
            <p className="ws-field-label">প্রকাশনা</p>
            <p className="disabled-hint">লেখা শুরুর পর এখানে SEO, ফিচার্ড ইমেজ ও প্রকাশনা অপশন দেখা যাবে।</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ExistingArticleWorkspace({ articleId }: { articleId: number }) {
  const { data: article, isLoading, isError } = useEditorialArticle(articleId);
  const { data: currentUser } = useCurrentUser();
  const publishMutation = usePublishArticle(articleId);

  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handleSubmitForReview() {
    setIsSubmittingReview(true);
    setSubmitError(null);
    try {
      const { apiClient } = await import("@/api/client");
      await apiClient.post(`/editorial/articles/${articleId}/submit-for-review`);
      window.location.reload();
    } catch {
      setSubmitError("রিভিউতে পাঠানো যায়নি।");
    } finally {
      setIsSubmittingReview(false);
    }
  }

  async function handleContentAutosave(json: JSONContent) {
    await updateArticleMeta(articleId, { rich_content: json as Record<string, unknown> });
  }

  if (isLoading) return <Loading />;
  if (isError || !article) return <ErrorMessage message="আর্টিকেল পাওয়া যায়নি।" />;

  const hasContent =
    article.rich_content && JSON.stringify(article.rich_content) !== JSON.stringify({ type: "doc", content: [] });
  const isJournalist = currentUser?.is_journalist;

  return (
    <div className="article-workspace">
      <EditorialLockBanner articleId={articleId} />

      <div className="workspace-header-bar">
        <span className={`status-badge status-${article.status}`}>{article.status}</span>

        {article.status === "draft" && isJournalist && (
          <button className="btn-primary" onClick={handleSubmitForReview} disabled={isSubmittingReview || !hasContent}>
            {isSubmittingReview ? "পাঠানো হচ্ছে..." : "রিভিউতে জমা দাও →"}
          </button>
        )}
        {article.status !== "draft" && article.status !== "published" && isJournalist && (
          <span className="ws-review-hint">📨 এডিটোরিয়াল টিমের রিভিউয়ের অপেক্ষায়</span>
        )}
        {article.status !== "published" && !isJournalist && (
          <button
            className="btn-primary"
            onClick={() => publishMutation.mutate()}
            disabled={publishMutation.isPending || !hasContent || article.status !== "approved"}
            title={
              article.status !== "approved"
                ? "প্রথমে ডান পাশের Workflow প্যানেল থেকে আর্টিকেল 'অনুমোদিত' করাতে হবে"
                : !hasContent
                ? "প্রথমে কিছু লেখো"
                : ""
            }
          >
            {publishMutation.isPending
              ? "পাবলিশ হচ্ছে..."
              : article.status === "approved"
              ? "পাবলিশ করো"
              : "🔒 অনুমোদনের অপেক্ষায়"}
          </button>
        )}
      </div>
      {submitError && <p className="form-error">{submitError}</p>}
      {publishMutation.isSuccess && <p className="info-banner">আর্টিকেল সফলভাবে প্রকাশিত হয়েছে!</p>}

      <div className="workspace-main-layout">
        <div className="workspace-content-column">
          <HeaderMetaFields article={article as Article} />
          <CategorizationFields article={article as Article} selectedTagIds={selectedTagIds} onTagsChange={setSelectedTagIds} />

          <div className="workspace-section rte-section">
            <RichTextEditor
              content={(article.rich_content as JSONContent) ?? ""}
              onChange={() => {}}
              onAutosave={handleContentAutosave}
              placeholder="সংবাদের মূল অংশ লেখো... ('/' চাপলে ইনসার্ট মেনু খুলবে)"
              articleId={article.id}
            />
          </div>

          <VersionHistoryPanel
            articleId={article.id}
            currentHeadline={article.headline}
            currentRichContent={article.rich_content}
          />
        </div>

        <div className="workspace-sidebar-column">
          <WorkflowStatusPanel article={article as Article} />
          <PublishingSidebar
            articleId={article.id}
            articleStatus={article.status}
            defaultTitle={article.headline}
            onStatusChange={() => window.location.reload()}
          />

          <div className="workspace-panel accordion-card">
            <SidebarAccordionSection title="লেখক ও অবদানকারী">
              <CoAuthorsPanel article={article as Article} />
            </SidebarAccordionSection>
            <SidebarAccordionSection title="সম্পর্কিত সংবাদ">
              <RelatedArticlesPanel articleId={article.id} />
            </SidebarAccordionSection>
            <SidebarAccordionSection title="অনুবাদ">
              <TranslationPanel articleId={article.id} />
            </SidebarAccordionSection>
            {article.status !== "published" && (
              <SidebarAccordionSection title="এমবার্গো">
                <EmbargoPanel articleId={article.id} />
              </SidebarAccordionSection>
            )}
            {article.status === "published" && (
              <>
                <SidebarAccordionSection title="সংশোধনী">
                  <CorrectionsPanel articleId={article.id} />
                </SidebarAccordionSection>
                <SidebarAccordionSection title="সোশ্যাল মিডিয়া পোস্ট">
                  <SocialPostPanel articleId={article.id} />
                </SidebarAccordionSection>
                <SidebarAccordionSection title="সিন্ডিকেশন">
                  <SyndicationPanel articleId={article.id} />
                </SidebarAccordionSection>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}