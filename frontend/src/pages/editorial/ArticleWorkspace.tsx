import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import type { JSONContent } from "@tiptap/react";

import { createArticle, downloadArticleDocx, updateArticleMeta } from "@/api/articles";
import { useToast } from "@/components/common/UiFeedback";
import ArticleTrail, { HolderChip } from "@/components/common/ArticleTrail";
import DeskPicker from "@/components/editor/DeskPicker";
import AiAssistPanel from "@/components/editor/AiAssistPanel";
import PublishChecklistPanel from "@/components/editor/PublishChecklistPanel";
import { classifySaveError } from "@/lib/editorSave";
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
import { useCurrentUser } from "@/hooks/useAuth";
import { useCollabAccess } from "@/hooks/useCollabAccess";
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

/**
 * নতুন আর্টিকেল -- আগে শিরোনাম লিখলেই (৮০০ms পর) ডাটাবেজে খসড়া তৈরি হয়ে যেত,
 * আধা-লেখা শিরোনামসহ, আর পেজ হঠাৎ অন্য URL-এ চলে যেত। এখন সবকিছু শুধু
 * ব্রাউজারে থাকে; "খসড়া সংরক্ষণ করো" চাপলেই কেবল একবার আর্টিকেল তৈরি হয়।
 * শিরোনাম লেখার সময়ই নিচে মূল লেখার এডিটর খোলা থাকে।
 */
function makeSlug(text: string): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  return base || `news-${Date.now().toString(36)}`;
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
  const [body, setBody] = useState<JSONContent | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bodyText = body ? JSON.stringify(body) : "";
  const hasBody = !!body && bodyText !== JSON.stringify({ type: "doc", content: [{ type: "paragraph" }] }) && bodyText !== JSON.stringify({ type: "doc", content: [] });
  const isDirty = !!(headline.trim() || kicker.trim() || subHeadline.trim() || hasBody);
  const canSave = !!headline.trim() && categoryId > 0 && !isSaving;

  // না-সংরক্ষিত লেখা থাকলে ট্যাব বন্ধ/রিফ্রেশে সতর্কবার্তা
  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  function handleHeadlineChange(value: string) {
    setHeadline(value);
    if (!slugTouched) setSlug(value.trim() ? makeSlug(value) : "");
  }

  async function handleSave() {
    if (!canSave) return;
    setIsSaving(true);
    setError(null);
    try {
      const article = await createArticle({
        headline: headline.trim(),
        kicker: kicker.trim() || undefined,
        sub_headline: subHeadline.trim() || undefined,
        slug: slug.trim() || makeSlug(headline),
        primary_category_id: categoryId,
      });
      let saved = article;
      if (hasBody && body) {
        saved = await updateArticleMeta(article.id, { rich_content: body as Record<string, unknown> });
      }
      queryClient.setQueryData(["editorialArticle", article.id], saved);
      navigate(`/editorial/articles/${article.id}`, { replace: true });
    } catch (e) {
      const detail = (e as { response?: { data?: { detail?: string } } }).response?.data?.detail;
      setError(detail ?? "সংরক্ষণ করা যায়নি। ইন্টারনেট ও ক্যাটাগরি দেখে আবার চেষ্টা করুন।");
      setIsSaving(false);
    }
  }

  return (
    <div className="article-workspace">
      <div className="workspace-header-bar">
        <span className="status-badge status-draft">নতুন খসড়া</span>
        <span className="ws-inline-status">{isDirty ? "এখনো সংরক্ষিত হয়নি" : "লেখা শুরু করুন"}</span>
        <button type="button" className="btn-primary" onClick={handleSave} disabled={!canSave}>
          {isSaving ? "সংরক্ষণ হচ্ছে..." : "খসড়া সংরক্ষণ করো"}
        </button>
      </div>
      {error && <p className="form-error">{error}</p>}

      <div className="workspace-main-layout">
        <div className="workspace-content-column">
          <div className="workspace-section header-meta-section">
            <input value={kicker} onChange={(e) => setKicker(e.target.value)} placeholder="কিকার (যেমন: এক্সক্লুসিভ, জাতীয়)" className="kicker-input" />
            <textarea value={headline} onChange={(e) => handleHeadlineChange(e.target.value)} placeholder="শিরোনাম লেখা শুরু করো..." className="headline-input" rows={2} autoFocus />
            <textarea value={subHeadline} onChange={(e) => setSubHeadline(e.target.value)} placeholder="উপ-শিরোনাম (ঐচ্ছিক)" className="subheadline-input" rows={1} />
            <div className="slug-display">
              <span>/articles/</span>
              <input value={slug} onChange={(e) => { setSlug(e.target.value); setSlugTouched(true); }} className="slug-inline-input" placeholder="লিংকের নাম (স্বয়ংক্রিয়)" />
            </div>
          </div>

          <div className="workspace-section">
            <p className="ws-field-label">বিভাগ (আবশ্যক)</p>
            <select className="ws-select" value={categoryId} onChange={(e) => setCategoryId(Number(e.target.value))}>
              <option value={0}>-- বেছে নাও --</option>
              {categories?.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>

          <div className="workspace-section rte-section">
            <RichTextEditor
              content=""
              onChange={setBody}
              placeholder="সংবাদের মূল অংশ লেখো... ('/' চাপলে ইনসার্ট মেনু খুলবে)"
            />
          </div>
        </div>

        <div className="workspace-sidebar-column">
          <div className="workspace-panel">
            <p className="ws-field-label">প্রকাশনা</p>
            <p className="disabled-hint">খসড়া সংরক্ষণ করলে এখানে SEO, ফিচার্ড ইমেজ, ওয়ার্কফ্লো ও প্রকাশনা অপশন আসবে। সংরক্ষণের আগে কিছুই সার্ভারে যায় না।</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ExistingArticleWorkspace({ articleId }: { articleId: number }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: article, isLoading, isError } = useEditorialArticle(articleId);
  const { data: currentUser } = useCurrentUser();
  const { data: collabAccess, isLoading: collabLoading } = useCollabAccess(articleId);
  const collabOn = !!collabAccess?.enabled;
  const publishMutation = usePublishArticle(articleId);

  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [tab, setTab] = useState<"details" | "publish" | "workflow" | "more">("details");
  const [preview, setPreview] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [metaNonce, setMetaNonce] = useState(0);
  const [lockedBy, setLockedBy] = useState<string | null>(null);
  const versionRef = useRef<number>(0);
  const versionInit = useRef(false);
  if (article && !versionInit.current) {
    versionRef.current = article.rich_content_version ?? 0;
    versionInit.current = true;
  }

  async function handleSubmitForReview() {
    setIsSubmittingReview(true);
    setSubmitError(null);
    try {
      const { apiClient } = await import("@/api/client");
      await apiClient.post(`/editorial/articles/${articleId}/submit-for-review`);
      window.location.reload();
    } catch (e) {
      const d = (e as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      setSubmitError(typeof d === "string" ? d : "রিভিউতে পাঠানো যায়নি।");
    } finally {
      setIsSubmittingReview(false);
    }
  }

  async function handleContentAutosave(json: JSONContent, opts?: { baseVersion?: number; collab?: boolean }) {
    try {
      // সহ-সম্পাদনায় Yjs-ই সত্য; নেতা ক্লায়েন্ট সংস্করণ-যাচাই ছাড়া (X-Collab) সেভ করে
      const saved = await updateArticleMeta(
        articleId,
        opts?.collab
          ? { rich_content: json as Record<string, unknown> }
          : { rich_content: json as Record<string, unknown>, expected_version: opts?.baseVersion ?? versionRef.current },
        { collab: !!opts?.collab },
      );
      if (typeof saved.rich_content_version === "number") versionRef.current = saved.rich_content_version;
    } catch (e) {
      throw classifySaveError(e);
    }
  }

  if (isLoading || collabLoading) return <Loading />;
  if (isError || !article) return <ErrorMessage message="আর্টিকেল পাওয়া যায়নি।" />;

  const hasContent =
    article.rich_content && JSON.stringify(article.rich_content) !== JSON.stringify({ type: "doc", content: [] });
  const isJournalist = currentUser?.is_journalist;

  return (
    <div className={`article-workspace${focusMode ? " is-focus" : ""}`}>
      {!collabOn && <EditorialLockBanner articleId={articleId} onLockedByOther={setLockedBy} />}

      <div className="workspace-header-bar">
        <span className={`status-badge status-${article.status}`}>{article.status}</span>
        <div className="ws-holder">
          {article.desk_name && <span className="ws-desk">{article.desk_name}</span>}
          <HolderChip a={article} />
          {article.trail && <ArticleTrail trail={article.trail} />}
        </div>
        <div className="ws-view-toggles">
          <button type="button" className={`ws-toggle${preview ? " is-on" : ""}`} onClick={() => setPreview((v) => !v)} aria-pressed={preview}>
            {preview ? "✎ লেখা" : "👁 প্রিভিউ"}
          </button>
          {articleId && (
            <>
              <button type="button" className="ws-toggle" onClick={() => window.open(`/editorial/articles/${articleId}/print`, "_blank")} title="প্রিন্ট বা PDF হিসেবে সংরক্ষণ">🖨 প্রিন্ট/PDF</button>
              <button type="button" className="ws-toggle" onClick={() => downloadArticleDocx(articleId, article?.headline?.slice(0, 40) ?? "article").catch(() => toast.error("Word ফাইল তৈরি করা যায়নি"))} title="Word (.docx) ডাউনলোড">⬇ Word</button>
            </>
          )}
          <button type="button" className={`ws-toggle${focusMode ? " is-on" : ""}`} onClick={() => setFocusMode((v) => !v)} aria-pressed={focusMode}>
            {focusMode ? "↔ পূর্ণ দৃশ্য" : "◎ ফোকাস"}
          </button>
        </div>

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
          <HeaderMetaFields key={metaNonce} article={article as Article} />

          <div className="workspace-section rte-section">
            <RichTextEditor
              content={(article.rich_content as JSONContent) ?? ""}
              onChange={() => {}}
              onAutosave={handleContentAutosave}
              placeholder="সংবাদের মূল অংশ লেখো... ('/' চাপলে ইনসার্ট মেনু খুলবে)"
              articleId={article.id}
              collabAccess={collabAccess}
              preview={preview}
              backupKey={`article:${article.id}`}
              suggestAuthor={{ id: currentUser?.id ?? null, name: `${currentUser?.first_name ?? ""} ${currentUser?.last_name ?? ""}`.trim() }}
              readOnlyReason={lockedBy ? `${lockedBy} এই মুহূর্তে এডিট করছেন — আপনি শুধু পড়তে পারবেন।` : null}
              onSaved={() => queryClient.invalidateQueries({ queryKey: ["article-checklist", article.id] })}
            />
          </div>
        </div>

        <div className="workspace-sidebar-column">
          <div className="ws-tabs" role="tablist">
            {([["details", "বিবরণ"], ["publish", "প্রকাশনা"], ["workflow", "ওয়ার্কফ্লো"], ["more", "আরও"]] as const).map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} className={`ws-tab${tab === k ? " is-active" : ""}`} onClick={() => setTab(k)}>
                {label}
              </button>
            ))}
          </div>

          <div className="ws-tabpanel" hidden={tab !== "details"}>
            <div className="workspace-panel"><DeskPicker articleId={article.id} deskId={article.desk_id} /></div>
            <CategorizationFields article={article as Article} selectedTagIds={selectedTagIds} onTagsChange={setSelectedTagIds} />
            <div className="workspace-panel accordion-card">
              <SidebarAccordionSection title="লেখক ও অবদানকারী">
                <CoAuthorsPanel article={article as Article} />
              </SidebarAccordionSection>
            </div>
          </div>

          <div className="ws-tabpanel" hidden={tab !== "publish"}>
            <PublishingSidebar
              articleId={article.id}
              articleStatus={article.status}
              defaultTitle={article.headline}
              onStatusChange={() => window.location.reload()}
            />
          </div>

          <div className="ws-tabpanel" hidden={tab !== "workflow"}>
            <PublishChecklistPanel articleId={article.id} />
            <WorkflowStatusPanel article={article as Article} />
            {article.status !== "published" && (
              <div className="workspace-panel accordion-card">
                <SidebarAccordionSection title="এমবার্গো">
                  <EmbargoPanel articleId={article.id} />
                </SidebarAccordionSection>
              </div>
            )}
            <VersionHistoryPanel
              articleId={article.id}
              currentHeadline={article.headline}
              currentRichContent={article.rich_content}
            />
          </div>

          <div className="ws-tabpanel" hidden={tab !== "more"}>
          <AiAssistPanel
            articleId={article.id}
            onApplied={async () => {
              await queryClient.invalidateQueries({ queryKey: ["editorialArticle", article.id] });
              setMetaNonce((n) => n + 1);
            }}
          />
          <div className="workspace-panel accordion-card">
            <SidebarAccordionSection title="সম্পর্কিত সংবাদ">
              <RelatedArticlesPanel articleId={article.id} />
            </SidebarAccordionSection>
            <SidebarAccordionSection title="অনুবাদ">
              <TranslationPanel articleId={article.id} />
            </SidebarAccordionSection>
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
    </div>
  );
}