import { useEffect, useState } from "react";

import { useSeoMetadata, useUpsertSeoMetadata } from "@/hooks/useEditorialArticles";

interface SeoPanelProps {
  articleId: number;
  defaultTitle: string;
}

export default function SeoPanel({ articleId, defaultTitle }: SeoPanelProps) {
  const { data: seo } = useSeoMetadata(articleId);
  const upsertMutation = useUpsertSeoMetadata(articleId);

  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");

  useEffect(() => {
    if (seo) {
      setMetaTitle(seo.meta_title ?? "");
      setMetaDescription(seo.meta_description ?? "");
    }
  }, [seo]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    upsertMutation.mutate({ meta_title: metaTitle, meta_description: metaDescription });
  }

  return (
    <div className="seo-panel">
      <h4>SEO সেটিংস</h4>

      <div className="seo-preview">
        <p className="seo-preview-title">{metaTitle || defaultTitle}</p>
        <p className="seo-preview-description">
          {metaDescription || "কোনো মেটা ডেসক্রিপশন সেট করা হয়নি — সার্চ ইঞ্জিন নিজে থেকে একটা বেছে নেবে।"}
        </p>
      </div>

      <form onSubmit={handleSave} className="admin-form">
        <label>
          মেটা টাইটেল (খালি রাখলে হেডলাইন ব্যবহার হবে)
          <input value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} maxLength={255} />
        </label>
        <label>
          মেটা ডেসক্রিপশন
          <textarea
            value={metaDescription}
            onChange={(e) => setMetaDescription(e.target.value)}
            maxLength={300}
            rows={2}
          />
        </label>
        <button type="submit" className="btn-secondary" disabled={upsertMutation.isPending}>
          {upsertMutation.isPending ? "সেভ হচ্ছে..." : "SEO সেভ করো"}
        </button>
      </form>
    </div>
  );
}