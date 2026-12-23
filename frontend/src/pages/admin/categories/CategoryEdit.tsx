import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import {
  useCategoriesAdmin,
  useCategoryById,
  useUpdateCategory,
} from "@/hooks/admin/useCategoriesAdmin";

export default function CategoryEditPage() {
  const { id } = useParams<{ id: string }>();
  const categoryId = Number(id);

  const { data: category, isLoading, isError } = useCategoryById(categoryId);
  const { data: allCategories } = useCategoriesAdmin();
  const updateMutation = useUpdateCategory(categoryId);

  const [formData, setFormData] = useState({
    name: "",
    parent_id: "",
    description: "",
    color_hex: "#1a1a2e",
    is_menu_item: false,
    is_sensitive: false,
    show_on_homepage: false,
    sort_order: "0",
  });

  // ডেটা লোড হওয়ার পর ফর্ম প্রি-ফিল করা হচ্ছে
  useEffect(() => {
    if (category) {
      setFormData({
        name: category.name,
        parent_id: category.parent_id ? String(category.parent_id) : "",
        description: category.description ?? "",
        color_hex: category.color_hex ?? "#1a1a2e",
        is_menu_item: category.is_menu_item,
        is_sensitive: category.is_sensitive,
        show_on_homepage: category.show_on_homepage,
        sort_order: String(category.sort_order),
      });
    }
  }, [category]);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) {
    const { name, value, type } = e.target;
    if (type === "checkbox") {
      setFormData({ ...formData, [name]: (e.target as HTMLInputElement).checked });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    updateMutation.mutate({
      name: formData.name,
      parent_id: formData.parent_id ? Number(formData.parent_id) : null,
      description: formData.description,
      color_hex: formData.color_hex,
      is_menu_item: formData.is_menu_item,
      is_sensitive: formData.is_sensitive,
      show_on_homepage: formData.show_on_homepage,
      sort_order: Number(formData.sort_order) || 0,
    });
  }

  if (isLoading) return <Loading />;
  if (isError || !category) return <ErrorMessage message="ক্যাটাগরি পাওয়া যায়নি।" />;

  // নিজেকে এবং নিজের সাব-ক্যাটাগরিগুলোকে প্যারেন্ট অপশন থেকে বাদ দেওয়া হচ্ছে (লুপ প্রতিরোধে)
  const validParents = (allCategories ?? []).filter(
    (c) =>
      c.id !== categoryId &&
      !c.materialized_path?.includes(`/${categoryId}/`),
  );

  // ব্যাকএন্ড থেকে কোনো এরর (যেমন লুপ এরর) এলে তা দেখানো
  const errorDetail = (
    updateMutation.error as { response?: { data?: { detail?: unknown } } } | null
  )?.response?.data?.detail;

  return (
    <div className="admin-form-page">
      <div className="admin-form-header">
        <h2>এডিট করো: {category.name}</h2>
        <Link to="/admin/categories">← তালিকায় ফিরে যাও</Link>
      </div>

      <form onSubmit={handleSubmit} className="admin-form">
        <label>
          নাম
          <input name="name" value={formData.name} onChange={handleChange} required />
        </label>
        <label>
          Slug (পাবলিশের পর অপরিবর্তনীয়)
          <input value={category.slug} disabled />
        </label>
        <label>
          প্যারেন্ট ক্যাটাগরি
          <select name="parent_id" value={formData.parent_id} onChange={handleChange}>
            <option value="">-- মূল ক্যাটাগরি (কোনো প্যারেন্ট নেই) --</option>
            {validParents.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          বিবরণ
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
          সংবেদনশীল কনটেন্ট
        </label>

        {updateMutation.isError && (
          <p className="form-error">
            {typeof errorDetail === "string" ? errorDetail : "আপডেট করা যায়নি।"}
          </p>
        )}

        <button type="submit" className="btn-primary" disabled={updateMutation.isPending}>
          {updateMutation.isPending ? "সেভ হচ্ছে..." : "সেভ করো"}
        </button>
      </form>
    </div>
  );
}
