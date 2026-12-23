import { useState } from "react";

import { useCategories } from "@/hooks/useTaxonomy";
import { useCreateArticle } from "@/hooks/useEditorialArticles";

export default function CreateArticlePage() {
  const { data: categories } = useCategories();
  const createMutation = useCreateArticle();

  const [formData, setFormData] = useState({
    headline: "",
    sub_headline: "",
    slug: "",
    kicker: "",
    primary_category_id: 0,
    is_breaking: false,
  });

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value, type } = e.target;
    if (type === "checkbox") {
      setFormData({ ...formData, [name]: (e.target as HTMLInputElement).checked });
    } else if (name === "primary_category_id") {
      setFormData({ ...formData, [name]: Number(value) });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  }

  function generateSlug() {
    const slug = formData.headline
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/\s+/g, "-");
    setFormData({ ...formData, slug });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(formData);
  }

  return (
    <div className="editorial-form-container">
      <h2>নতুন আর্টিকেল লেখো</h2>
      <form onSubmit={handleSubmit} className="editorial-form">
        <label>
          হেডলাইন
          <input name="headline" value={formData.headline} onChange={handleChange} required />
        </label>
        <label>
          সাব-হেডলাইন (ঐচ্ছিক)
          <input name="sub_headline" value={formData.sub_headline} onChange={handleChange} />
        </label>
        <label>
          কিকার (ঐচ্ছিক, যেমন "EXCLUSIVE")
          <input name="kicker" value={formData.kicker} onChange={handleChange} />
        </label>
        <label>
          Slug (URL-এর অংশ)
          <div className="slug-input-row">
            <input name="slug" value={formData.slug} onChange={handleChange} required />
            <button type="button" onClick={generateSlug} className="btn-secondary">
              হেডলাইন থেকে তৈরি করো
            </button>
          </div>
        </label>
        <label>
          ক্যাটাগরি
          <select
            name="primary_category_id"
            value={formData.primary_category_id}
            onChange={handleChange}
            required
          >
            <option value={0}>-- বেছে নাও --</option>
            {categories?.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </label>
        <label className="checkbox-label">
          <input
            type="checkbox"
            name="is_breaking"
            checked={formData.is_breaking}
            onChange={handleChange}
          />
          ব্রেকিং নিউজ হিসেবে চিহ্নিত করো
        </label>

        {createMutation.isError && (
          <p className="form-error">আর্টিকেল তৈরি করা যায়নি — slug হয়তো আগে থেকেই ব্যবহৃত।</p>
        )}

        <button
          type="submit"
          className="btn-primary"
          disabled={createMutation.isPending || formData.primary_category_id === 0}
        >
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "ড্রাফট তৈরি করো"}
        </button>
      </form>
    </div>
  );
}