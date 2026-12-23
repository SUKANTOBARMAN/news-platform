import { useState } from "react";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useClassifiedCategories, useCreateClassifiedCategory } from "@/hooks/useClassifieds";

export default function ClassifiedCategoriesIndexPage() {
  const { data: categories, isLoading, isError } = useClassifiedCategories();
  const createMutation = useCreateClassifiedCategory();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { name, slug },
      {
        onSuccess: () => {
          setName("");
          setSlug("");
        },
      },
    );
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>শ্রেণীবদ্ধ বিজ্ঞাপনের ক্যাটাগরি</h2>

      <form onSubmit={handleCreate} className="inline-create-form">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="নাম" required />
        <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="slug" required />
        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "যোগ হচ্ছে..." : "+ যোগ করো"}
        </button>
      </form>

      {createMutation.isError && <p className="form-error">তৈরি করা যায়নি — slug হয়তো আগে থেকেই আছে।</p>}

      <table className="admin-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>নাম</th>
            <th>Slug</th>
          </tr>
        </thead>
        <tbody>
          {categories?.map((cat) => (
            <tr key={cat.id}>
              <td>{cat.id}</td>
              <td>{cat.name}</td>
              <td>
                <code>{cat.slug}</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {categories?.length === 0 && <p>এখনো কোনো ক্যাটাগরি তৈরি করা হয়নি।</p>}
    </div>
  );
}