import { useState } from "react";
import { useParams } from "react-router-dom";

import BlockEditor from "@/components/common/BlockEditor";
import CorrectionsPanel from "@/components/common/CorrectionsPanel";
import EmbargoPanel from "@/components/common/EmbargoPanel";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import TranslationPanel from "@/components/common/TranslationPanel";
import {
  useAddBlock,
  useDeleteBlock,
  useEditorialArticle,
  usePublishArticle,
  useSetTags,
} from "@/hooks/useEditorialArticles";
import { useTags } from "@/hooks/useTaxonomy";
import { useRequestAudio } from "@/hooks/useMultimedia";
import PublishingSidebar from "@/components/editor/PublishingSidebar";
import SocialPostPanel from "@/components/common/SocialPostPanel";
import SyndicationPanel from "@/components/common/SyndicationPanel";

export default function ArticleEditorPage() {
  const { id } = useParams<{ id: string }>();
  const articleId = Number(id);

  const { data: article, isLoading, isError } = useEditorialArticle(articleId);
  const { data: allTags } = useTags();
  const addBlockMutation = useAddBlock(articleId);
  const deleteBlockMutation = useDeleteBlock(articleId);
  const publishMutation = usePublishArticle(articleId);
  const setTagsMutation = useSetTags(articleId);
  const requestAudioMutation = useRequestAudio(articleId);

  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);

  function toggleTag(tagId: number) {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId],
    );
  }

  if (isLoading) return <Loading />;
  if (isError || !article) return <ErrorMessage message="আর্টিকেল পাওয়া যায়নি।" />;

  return (
    <div className="article-editor-page">
      <div className="editor-header">
        <div>
          <h2>{article.headline}</h2>
          <span className={`status-badge status-${article.status}`}>{article.status}</span>
        </div>
        {article.status !== "published" && (
          <button
            className="btn-primary"
            onClick={() => publishMutation.mutate()}
            disabled={publishMutation.isPending || article.blocks.length === 0}
            title={article.blocks.length === 0 ? "প্রথমে অন্তত একটা ব্লক যোগ করো" : ""}
          >
            {publishMutation.isPending ? "পাবলিশ হচ্ছে..." : "পাবলিশ করো"}
          </button>
        )}
      </div>

      {publishMutation.isSuccess && <p className="info-banner">আর্টিকেল সফলভাবে প্রকাশিত হয়েছে!</p>}
      {publishMutation.isError && (
        <p className="form-error">
          পাবলিশ করা যায়নি — এমবার্গো সক্রিয় থাকতে পারে, নিচের প্যানেল চেক করো।
        </p>
      )}

      <BlockEditor
        blocks={article.blocks}
        onAddBlock={(blockType, content) => addBlockMutation.mutate({ block_type: blockType, content, sort_order: article.blocks.length })}
        onDeleteBlock={(blockId) => deleteBlockMutation.mutate(blockId)}
        isAdding={addBlockMutation.isPending}
      />

      <div className="tags-section">
        <h3>ট্যাগ</h3>
        <div className="tags-selector">
          {allTags?.map((tag) => (
            <button
              key={tag.id}
              type="button"
              className={`tag-chip ${selectedTagIds.includes(tag.id) ? "tag-chip-selected" : ""}`}
              onClick={() => toggleTag(tag.id)}
            >
              {tag.name}
            </button>
          ))}
        </div>
        <button
          className="btn-secondary"
          onClick={() => setTagsMutation.mutate(selectedTagIds)}
          disabled={setTagsMutation.isPending}
        >
          ট্যাগ সেভ করো
        </button>
      </div>

      <TranslationPanel articleId={article.id} />
      <PublishingSidebar
        articleId={article.id}
        articleStatus={article.status}
        defaultTitle={article.headline}
        onStatusChange={() => window.location.reload()}
      />

      {article.status !== "published" && <EmbargoPanel articleId={article.id} />}

      {article.status === "published" && <CorrectionsPanel articleId={article.id} />}
      {article.status === "published" && <SocialPostPanel articleId={article.id} />}
      {article.status === "published" && <SyndicationPanel articleId={article.id} />}
      {article.status === "published" && (
        <div className="audio-request-panel">
          <h4>অডিও ভার্সন</h4>
          <button
            className="btn-secondary"
            onClick={() => requestAudioMutation.mutate()}
            disabled={requestAudioMutation.isPending || requestAudioMutation.isSuccess}
          >
            {requestAudioMutation.isSuccess
              ? "✓ অনুরোধ পাঠানো হয়েছে (প্রসেসিং)"
              : requestAudioMutation.isPending
                ? "অনুরোধ পাঠানো হচ্ছে..."
                : "🎧 TTS অডিও ভার্সন জেনারেট করো"}
          </button>
          {requestAudioMutation.isError && (
            <p className="form-error">অনুরোধ ব্যর্থ — অলরেডি অডিও থাকতে পারে।</p>
          )}
        </div>
      )}
    </div>
  );
}