import { useState } from "react";

import { useCategories } from "@/hooks/useTaxonomy";
import { useCreateLiveEvent } from "@/hooks/useMultimedia";

export default function CreateLiveEventPage() {
  const { data: categories } = useCategories();
  const createMutation = useCreateLiveEvent();

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [categoryId, setCategoryId] = useState(0);
  const [isBreaking, setIsBreaking] = useState(false);

  function generateSlug() {
    setSlug(title.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-"));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate({
      title,
      slug,
      primary_category_id: categoryId,
      is_breaking: isBreaking,
    });
  }

  return (
    <div className="admin-form-page">
      <h2>নতুন লাইভ কভারেজ শুরু করো</h2>
      <form onSubmit={handleSubmit} className="admin-form">
        <label>
          শিরোনাম
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </label>
        <label>
          Slug
          <div className="slug-input-row">
            <input value={slug} onChange={(e) => setSlug(e.target.value)} required />
            <button type="button" onClick={generateSlug} className="btn-secondary">
              তৈরি করো
            </button>
          </div>
        </label>
        <label>
          ক্যাটাগরি
          <select value={categoryId} onChange={(e) => setCategoryId(Number(e.target.value))} required>
            <option value={0}>-- বেছে নাও --</option>
            {categories?.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </label>
        <label className="checkbox-label">
          <input type="checkbox" checked={isBreaking} onChange={(e) => setIsBreaking(e.target.checked)} />
          ব্রেকিং হিসেবে চিহ্নিত করো
        </label>

        {createMutation.isError && <p className="form-error">তৈরি করা যায়নি।</p>}

        <button type="submit" className="btn-primary" disabled={createMutation.isPending || categoryId === 0}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "তৈরি করো"}
        </button>
      </form>
    </div>
  );
}