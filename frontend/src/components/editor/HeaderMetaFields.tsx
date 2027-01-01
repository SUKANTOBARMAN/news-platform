import { useState } from "react";

import HeadlineLab from "@/components/editor/HeadlineLab";
import { useUpdateArticleMeta } from "@/hooks/useEditorialArticles";
import { useDebouncedCallback } from "@/hooks/useDebounce";
import type { Article } from "@/types";

interface HeaderMetaFieldsProps {
  article: Article;
}

/**
 * "১. মেটা ও শিরোনাম সম্পর্কিত ফিল্ডস" (headline/sub-headline/kicker/slug/
 * excerpt) -- Slug পাবলিশের পর অপরিবর্তনীয় (backend-এ কোনো slug-update
 * endpoint নেই, ইচ্ছাকৃতভাবে -- URL স্থিতিশীল রাখতে)।
 */
export default function HeaderMetaFields({ article }: HeaderMetaFieldsProps) {
  const updateMutation = useUpdateArticleMeta(article.id);

  const [headline, setHeadline] = useState(article.headline);
  const [subHeadline, setSubHeadline] = useState(article.sub_headline ?? "");
  const [kicker, setKicker] = useState(article.kicker ?? "");
  const [excerpt, setExcerpt] = useState(article.excerpt ?? "");

  const debouncedSave = useDebouncedCallback((payload: Record<string, string>) => {
    updateMutation.mutate(payload);
  }, 1000);

  function handleChange(field: string, value: string, setter: (v: string) => void) {
    setter(value);
    debouncedSave({ [field]: value });
  }

  return (
    <div className="workspace-section header-meta-section">
      <input
        value={kicker}
        onChange={(e) => handleChange("kicker", e.target.value, setKicker)}
        placeholder="কিকার (যেমন: এক্সক্লুসিভ, জাতীয়)"
        className="kicker-input"
      />
      <textarea
        value={headline}
        onChange={(e) => handleChange("headline", e.target.value, setHeadline)}
        placeholder="প্রধান শিরোনাম লেখো..."
        className="headline-input"
        rows={2}
      />
      <HeadlineLab articleId={article.id} headline={headline} onPromoted={setHeadline} published={article.status === "published"} />
      <textarea
        value={subHeadline}
        onChange={(e) => handleChange("sub_headline", e.target.value, setSubHeadline)}
        placeholder="উপ-শিরোনাম (ঐচ্ছিক)"
        className="subheadline-input"
        rows={2}
      />
      <div className="slug-display">
        <span>URL: /articles/{article.slug}</span>
        <span className="slug-locked-hint">(প্রকাশের পর অপরিবর্তনীয়)</span>
      </div>
      <textarea
        value={excerpt}
        onChange={(e) => handleChange("excerpt", e.target.value, setExcerpt)}
        placeholder="সংক্ষিপ্ত সারাংশ (হোমপেজ/সোশ্যাল মিডিয়া প্রিভিউতে দেখাবে)"
        className="excerpt-input"
        rows={3}
        maxLength={300}
      />
      <span className="excerpt-counter">{excerpt.length}/300</span>

      {updateMutation.isPending && <span className="autosave-indicator autosave-saving">সেভ হচ্ছে...</span>}
    </div>
  );
}