import { useConfirm } from "@/components/common/UiFeedback";
import { useState } from "react";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useCreateTag, useDeleteTag, useTagsAdmin } from "@/hooks/admin/useTagsAdmin";

/**
 * নোট: Tag-এর জন্য আলাদা Create/Edit পেজ নেই -- backend-এ শুধু create/delete
 * আছে (কোনো update endpoint নেই), আর তৈরি করাটা এতই সহজ (নাম+slug) যে একটা
 * ইনলাইন ফর্মই যথেষ্ট, আলাদা পেজে নেওয়ার দরকার নেই।
 */
export default function TagsIndexPage() {
  const confirm = useConfirm();
  const { data: tags, isLoading, isError } = useTagsAdmin();
  const createMutation = useCreateTag();
  const deleteMutation = useDeleteTag();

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

  async function handleDelete(id: number, tagName: string) {
    if (await confirm({ title: "ট্যাগ ডিলিট করবেন?", message: `"${tagName}" ট্যাগটা মুছে ফেলা হবে।`, confirmLabel: "মুছে ফেলুন" })) {
      deleteMutation.mutate(id);
    }
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>ট্যাগ ম্যানেজমেন্ট</h2>

      <form onSubmit={handleCreate} className="inline-create-form">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="ট্যাগের নাম"
          required
        />
        <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="slug" required />
        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "যোগ হচ্ছে..." : "+ যোগ করো"}
        </button>
      </form>

      {createMutation.isError && (
        <p className="form-error">তৈরি করা যায়নি — slug হয়তো আগে থেকেই ব্যবহৃত।</p>
      )}

      <table className="admin-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>নাম</th>
            <th>Slug</th>
            <th>আর্টিকেল সংখ্যা</th>
            <th>অ্যাকশন</th>
          </tr>
        </thead>
        <tbody>
          {tags?.map((tag) => (
            <tr key={tag.id}>
              <td>{tag.id}</td>
              <td>{tag.name}</td>
              <td>
                <code>{tag.slug}</code>
              </td>
              <td>{tag.article_count}</td>
              <td>
                <button
                  className="link-button admin-delete"
                  onClick={() => handleDelete(tag.id, tag.name)}
                  disabled={deleteMutation.isPending}
                >
                  ডিলিট
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {tags?.length === 0 && <p>এখনো কোনো ট্যাগ তৈরি করা হয়নি।</p>}
    </div>
  );
}