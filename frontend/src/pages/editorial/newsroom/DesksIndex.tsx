import { useState } from "react";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useCreateDesk, useDesks } from "@/hooks/useNewsroom";

export default function DesksIndexPage() {
  const { data: desks, isLoading, isError } = useDesks();
  const createMutation = useCreateDesk();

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
      <h2>এডিটোরিয়াল ডেস্ক</h2>

      <form onSubmit={handleCreate} className="inline-create-form">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="ডেস্কের নাম" required />
        <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="slug" required />
        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "+ যোগ করো"}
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
          {desks?.map((desk) => (
            <tr key={desk.id}>
              <td>{desk.id}</td>
              <td>{desk.name}</td>
              <td>
                <code>{desk.slug}</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {desks?.length === 0 && <p>এখনো কোনো ডেস্ক তৈরি করা হয়নি।</p>}
    </div>
  );
}