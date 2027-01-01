import { useState } from "react";
import { Link } from "react-router-dom";

import { useCategoriesAdmin, useCreateCategory } from "@/hooks/admin/useCategoriesAdmin";

export default function CategoryCreatePage() {
  const { data: existingCategories } = useCategoriesAdmin();
  const createMutation = useCreateCategory();

  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    parent_id: "" as string | number,
    description: "",
    color_hex: "#1a1a2e",
    is_menu_item: true,
    is_sensitive: false,
    show_on_homepage: false,
    sort_order: "0",
  });

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    const { name, value, type } = e.target;
    if (type === "checkbox") {
      setFormData({ ...formData, [name]: (e.target as HTMLInputElement).checked });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  }

  function generateSlug() {
    const slug = formData.name.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-");
    setFormData({ ...formData, slug });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate({
      name: formData.name,
      slug: formData.slug,
      parent_id: formData.parent_id ? Number(formData.parent_id) : null,
      description: formData.description || undefined,
      color_hex: formData.color_hex,
      is_menu_item: formData.is_menu_item,
      is_sensitive: formData.is_sensitive,
      show_on_homepage: formData.show_on_homepage,
      sort_order: Number(formData.sort_order) || 0,
    });
  }

  return (
    <div className="admin-form-page">
      <div className="admin-form-header">
        <h2>নতুন ক্যাটাগরি</h2>
        <Link to="/admin/categories">← তালিকায় ফিরে যাও</Link>
      </div>

      <form onSubmit={handleSubmit} className="admin-form">
        <label>
          নাম
          <input name="name" value={formData.name} onChange={handleChange} required />
        </label>
        <label>
          Slug
          <div className="slug-input-row">
            <input name="slug" value={formData.slug} onChange={handleChange} required />
            <button type="button" onClick={generateSlug} className="btn-secondary">
              তৈরি করো
            </button>
          </div>
        </label>
        <label>
          প্যারেন্ট ক্যাটাগরি (ঐচ্ছিক)
          <select name="parent_id" value={formData.parent_id} onChange={handleChange}>
            <option value="">-- কোনো প্যারেন্ট নেই (টপ-লেভেল) --</option>
            {existingCategories?.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          বিবরণ (ঐচ্ছিক)
          <textarea name="description" value={formData.description} onChange={handleChange} rows={3} />
        </label>
        <label>
          রঙ
          <input type="color" name="color_hex" value={formData.color_hex} onChange={handleChange} />
        </label>
        <label className="checkbox-label">
          <input
            type="checkbox"
            name="is_menu_item"
            checked={formData.is_menu_item}
            onChange={handleChange}
          />
          নেভিগেশন মেনুতে দেখাও
        </label>
        <label className="checkbox-label">
          <input
            type="checkbox"
            name="is_sensitive"
            checked={formData.is_sensitive}
            onChange={handleChange}
          />
          সংবেদনশীল কনটেন্ট (বয়স-ভেরিফিকেশন/ওয়ার্নিং)
        </label>

        <label className="checkbox-label">
          <input type="checkbox" name="show_on_homepage" checked={formData.show_on_homepage} onChange={handleChange} />
          হোমপেজে আলাদা সেকশন হিসেবে দেখাও
        </label>
        <label>
          হোমপেজে ক্রম (ছোট সংখ্যা আগে আসে)
          <input type="number" name="sort_order" value={formData.sort_order} onChange={handleChange} />
        </label>

        {createMutation.isError && (
          <p className="form-error">তৈরি করা যায়নি — slug হয়তো আগে থেকেই ব্যবহৃত।</p>
        )}

        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "তৈরি করো"}
        </button>
      </form>
    </div>
  );
}