import { Link } from "react-router-dom";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useCategoriesAdmin, useDeleteCategory } from "@/hooks/admin/useCategoriesAdmin";

export default function CategoriesIndexPage() {
  const { data: categories, isLoading, isError } = useCategoriesAdmin();
  const deleteMutation = useDeleteCategory();

  function handleDelete(id: number, name: string) {
    if (window.confirm(`"${name}" ক্যাটাগরিটা কি সত্যিই ডিলিট করতে চাও?`)) {
      deleteMutation.mutate(id);
    }
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <div className="admin-index-header">
        <h2>ক্যাটাগরি ম্যানেজমেন্ট</h2>
        <Link to="/admin/categories/new" className="btn-primary">
          + নতুন ক্যাটাগরি
        </Link>
      </div>

      {deleteMutation.isError && (
        <p className="form-error">
          ডিলিট করা যায়নি — সম্ভবত এই ক্যাটাগরির সাব-ক্যাটাগরি আছে, আগে সেগুলো সরাও।
        </p>
      )}

      <table className="admin-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>নাম</th>
            <th>Slug</th>
            <th>প্যারেন্ট</th>
            <th>মেনুতে দেখাবে</th>
            <th>অ্যাকশন</th>
            <th>হোমপেজ</th>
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
              <td>{cat.parent_id ?? "—"}</td>
              <td>{cat.is_menu_item ? "✓" : "—"}</td>
              <td className="admin-table-actions">
                <Link to={`/admin/categories/${cat.id}/edit`}>এডিট</Link>
                <button
                  className="link-button admin-delete"
                  onClick={() => handleDelete(cat.id, cat.name)}
                  disabled={deleteMutation.isPending}
                >
                  ডিলিট
                </button>
              </td>
              <td>{cat.show_on_homepage ? `✓ (${cat.sort_order})` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {categories?.length === 0 && <p>এখনো কোনো ক্যাটাগরি তৈরি করা হয়নি।</p>}
    </div>
  );
}