import { useEffect, useState } from "react";

import { useUpdateArticleMeta } from "@/hooks/useEditorialArticles";
import {  useSetTags } from "@/hooks/useEditorialArticles";  //useAddBlock,
import { useCategories, useTags } from "@/hooks/useTaxonomy";
import { useDebouncedCallback } from "@/hooks/useDebounce";
import InstitutionPicker from "@/components/editor/InstitutionPicker";
import type { Article } from "@/types";

interface CategorizationFieldsProps {
  article: Article;
  selectedTagIds: number[];
  onTagsChange: (tagIds: number[]) => void;
}

/**
 * দুই-ধাপে ক্যাটাগরি বাছাই: প্রথমে টপ-লেভেল, তারপর সেটার সাব-ক্যাটাগরি
 * (থাকলে) পাশের dropdown-এ দেখায়। এতে সব ক্যাটাগরি একসাথে ফ্ল্যাট
 * dropdown-এ গুলিয়ে যাওয়ার সমস্যা হয় না -- ঠিক newspaper CMS-এ যেভাবে
 * "Section → Sub-section" আলাদা ধাপে বাছাই হয়।
 */
export default function CategorizationFields({
  article,
  selectedTagIds,
  onTagsChange,
}: CategorizationFieldsProps) {
  const { data: allCategories } = useCategories(); // পুরো tree (parent+child)
  const { data: allTags } = useTags();
  const updateMutation = useUpdateArticleMeta(article.id);
  const setTagsMutation = useSetTags(article.id);

  const [location, setLocation] = useState(article.location ?? "");
  const [customByline, setCustomByline] = useState(article.custom_byline ?? "");

  const currentCategory = allCategories?.find((c) => c.id === article.primary_category_id);
  const initialTopId = currentCategory?.parent_id ?? currentCategory?.id ?? 0;

  const [topCategoryId, setTopCategoryId] = useState<number>(initialTopId);
  const [subCategoryId, setSubCategoryId] = useState<number>(article.primary_category_id);

  useEffect(() => {
    if (currentCategory) {
      setTopCategoryId(currentCategory.parent_id ?? currentCategory.id);
      setSubCategoryId(article.primary_category_id);
    }
  }, [currentCategory, article.primary_category_id]);

  const topLevelCategories = allCategories?.filter((c) => c.parent_id === null) ?? [];
  const subCategories = allCategories?.filter((c) => c.parent_id === topCategoryId) ?? [];

  const debouncedSave = useDebouncedCallback((payload: Record<string, string>) => {
    updateMutation.mutate(payload);
  }, 1000);

  /** টপ-লেভেল বদলালে: সাব-ক্যাটাগরি না থাকলে সরাসরি সেটাই final category হয়ে যায় */
  function handleTopCategoryChange(id: number) {
    setTopCategoryId(id);
    const hasSubs = allCategories?.some((c) => c.parent_id === id) ?? false;
    if (!hasSubs) {
      setSubCategoryId(id);
      updateMutation.mutate({ primary_category_id: id } as never);
    }
    // sub থাকলে ইউজার পরের dropdown থেকে নির্দিষ্টভাবে বেছে নেবে -- এখনই সেভ হয় না
  }

  function handleSubCategoryChange(id: number) {
    setSubCategoryId(id);
    updateMutation.mutate({ primary_category_id: id } as never);
  }

  function toggleTag(tagId: number) {
    const updated = selectedTagIds.includes(tagId)
      ? selectedTagIds.filter((id) => id !== tagId)
      : [...selectedTagIds, tagId];
    onTagsChange(updated);
    setTagsMutation.mutate(updated);
  }

  return (
    <div className="workspace-section categorization-section">
      <div className="categorization-row">
        <label className="cat-step">
          <span className="cat-step-num">১</span>
          বিভাগ
          <select value={topCategoryId} onChange={(e) => handleTopCategoryChange(Number(e.target.value))}>
            <option value={0}>-- বেছে নাও --</option>
            {topLevelCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </label>

        {topCategoryId > 0 && subCategories.length > 0 && (
          <label className="cat-step cat-step-sub">
            <span className="cat-step-num">২</span>
            উপ-বিভাগ
            <select value={subCategoryId} onChange={(e) => handleSubCategoryChange(Number(e.target.value))}>
              <option value={topCategoryId}>(শুধু প্রধান বিভাগ)</option>
              {subCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </label>
        )}
        
        {topLevelCategories.find((c) => c.id === topCategoryId)?.slug === "campus" && (
          <InstitutionPicker articleId={article.id} currentInstitutionId={article.institution_id} />
        )}

        <label>
          অবস্থান/জেলা
          <input
            value={location}
            onChange={(e) => {
              setLocation(e.target.value);
              debouncedSave({ location: e.target.value });
            }}
            placeholder="যেমন: ঢাকা"
          />
        </label>

        <label>
          বাইলাইন
          <input
            value={customByline}
            onChange={(e) => {
              setCustomByline(e.target.value);
              debouncedSave({ custom_byline: e.target.value });
            }}
            placeholder="নিজস্ব প্রতিবেদক / রয়টার্স"
          />
        </label>
      </div>

      {topCategoryId > 0 && (
        <p className="cat-selected-path">
          নির্বাচিত: <strong>{topLevelCategories.find((c) => c.id === topCategoryId)?.name}</strong>
          {subCategoryId !== topCategoryId && (
            <>
              {" "}
              <span className="cat-path-sep">›</span>{" "}
              <strong>{subCategories.find((c) => c.id === subCategoryId)?.name}</strong>
            </>
          )}
        </p>
      )}

      <div className="tags-row">
        <span className="tags-row-label">ট্যাগ:</span>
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
      </div>
    </div>
  );
}