import { useState } from "react";

import { useArticles } from "@/hooks/useArticles";
import { useLinkTranslation, useTranslations } from "@/hooks/useEditorialArticles";

interface TranslationPanelProps {
  articleId: number;
}

const LOCALES = [
  { value: "bn", label: "বাংলা" },
  { value: "en", label: "English" },
  { value: "ar", label: "العربية" },
];

export default function TranslationPanel({ articleId }: TranslationPanelProps) {
  const { data: translations } = useTranslations(articleId);
  const { data: allArticles } = useArticles();
  const linkMutation = useLinkTranslation(articleId);

  const [selectedId, setSelectedId] = useState(0);
  const [locale, setLocale] = useState("en");
  const [isAiTranslated, setIsAiTranslated] = useState(false);

  function getHeadline(id: number) {
    return allArticles?.find((a) => a.id === id)?.headline ?? `আর্টিকেল #${id}`;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    linkMutation.mutate({ translatedArticleId: selectedId, locale }, { onSuccess: () => setSelectedId(0) });
  }

  const availableArticles = allArticles?.filter(
    (a) => a.id !== articleId && !translations?.some((t) => t.translated_article_id === a.id),
  );

  return (
    <div className="translation-panel">
      <h4>অনুবাদ লিংক</h4>

      <div className="translations-list">
        {translations?.map((t) => (
          <div key={t.id} className="translation-item">
            <span className="locale-badge">{LOCALES.find((l) => l.value === t.locale)?.label ?? t.locale}</span>
            <span>{getHeadline(t.translated_article_id)}</span>
            {t.is_ai_translated && <span className="ai-badge">AI অনুবাদ</span>}
          </div>
        ))}
        {(!translations || translations.length === 0) && (
          <p className="disabled-hint">এখনো কোনো অনুবাদ লিংক করা হয়নি।</p>
        )}
      </div>

      <form onSubmit={handleSubmit} className="translation-add-form">
        <select value={selectedId} onChange={(e) => setSelectedId(Number(e.target.value))}>
          <option value={0}>-- অনূদিত আর্টিকেল বেছে নাও --</option>
          {availableArticles?.map((a) => (
            <option key={a.id} value={a.id}>
              {a.headline}
            </option>
          ))}
        </select>
        <select value={locale} onChange={(e) => setLocale(e.target.value)}>
          {LOCALES.map((l) => (
            <option key={l.value} value={l.value}>
              {l.label}
            </option>
          ))}
        </select>
        <label className="checkbox-label">
          <input type="checkbox" checked={isAiTranslated} onChange={(e) => setIsAiTranslated(e.target.checked)} />
          AI অনুবাদ
        </label>
        <button type="submit" className="btn-secondary" disabled={linkMutation.isPending || !selectedId}>
          লিংক করো
        </button>
      </form>
    </div>
  );
}