import CharacterLimitInput from "@/components/editor/CharacterLimitInput";
import FeaturedImageSelector from "@/components/editor/FeaturedImageSelector";
import PublishSchedulePanel from "@/components/editor/PublishSchedulePanel";
import SeoScoreIndicator from "@/components/editor/SeoScoreIndicator";
import SocialPreviewCards from "@/components/editor/SocialPreviewCards";
import { useSeoMetadata, useUpsertSeoMetadata } from "@/hooks/useEditorialArticles";
import { useMyMedia } from "@/hooks/useMedia";
import { getMediaUrl } from "@/lib/utils";
import type { MediaAsset } from "@/types";

interface PublishingSidebarProps {
  articleId: number;
  articleStatus: string;
  defaultTitle: string;
  onStatusChange: () => void;
}

export default function PublishingSidebar({
  articleId,
  articleStatus,
  defaultTitle,
  onStatusChange,
}: PublishingSidebarProps) {
  const { data: seo } = useSeoMetadata(articleId);
  const { data: myMedia } = useMyMedia();
  const upsertMutation = useUpsertSeoMetadata(articleId);

  const metaTitle = seo?.meta_title ?? "";
  const metaDescription = seo?.meta_description ?? "";
  const seoWithFeaturedImage = seo as (typeof seo & { featured_image_asset_id?: number | null }) | undefined;
  const featuredImageAssetId = seoWithFeaturedImage?.featured_image_asset_id ?? null;
  const featuredAsset = myMedia?.find((m) => m.id === featuredImageAssetId);

  function handleMetaTitleChange(value: string) {
    upsertMutation.mutate({ meta_title: value });
  }

  function handleMetaDescriptionChange(value: string) {
    upsertMutation.mutate({ meta_description: value });
  }

  function handleFeaturedImageSelect(asset: MediaAsset | null) {
    upsertMutation.mutate({ featured_image_asset_id: asset?.id ?? undefined } as any);
  }

  return (
    <aside className="publishing-sidebar">
      <PublishSchedulePanel articleId={articleId} status={articleStatus} onStatusChange={onStatusChange} />

      <FeaturedImageSelector selectedAssetId={featuredImageAssetId} onSelect={handleFeaturedImageSelect} />

      <div className="seo-fields-panel">
        <p className="sidebar-panel-label">SEO</p>
        <CharacterLimitInput
          label="মেটা টাইটেল"
          value={metaTitle}
          onChange={handleMetaTitleChange}
          maxLength={60}
          placeholder="খালি রাখলে হেডলাইন ব্যবহার হবে"
        />
        <CharacterLimitInput
          label="মেটা ডেসক্রিপশন"
          value={metaDescription}
          onChange={handleMetaDescriptionChange}
          maxLength={160}
          multiline
        />
      </div>

      <SeoScoreIndicator headline={defaultTitle} metaTitle={metaTitle} metaDescription={metaDescription} />

      <SocialPreviewCards
        title={metaTitle || defaultTitle}
        description={metaDescription}
        imageUrl={featuredAsset ? getMediaUrl(featuredAsset.file_path) : null}
        siteName="নিউজ প্ল্যাটফর্ম"
      />
    </aside>
  );
}