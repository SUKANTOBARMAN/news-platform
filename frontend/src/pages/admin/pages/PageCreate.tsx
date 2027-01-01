import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useCreatePage } from "@/hooks/admin/useSettingsAdmin";

export default function PageCreatePage() {
  const createMutation = useCreatePage();
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [bodyText, setBodyText] = useState("");

  function generateSlug() {
    setSlug(title.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-"));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      {
        title,
        slug,
        content: { blocks: [{ type: "paragraph", text: bodyText }] },
      },
      { onSuccess: () => navigate("/admin/pages") },
    );
  }

  return (
    <div className="admin-form-page">
      <div className="admin-form-header">
        <h2>নতুন পেজ</h2>
        <Link to="/admin/pages">← তালিকায় ফিরে যাও</Link>
      </div>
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
          মূল কনটেন্ট
          <textarea value={bodyText} onChange={(e) => setBodyText(e.target.value)} rows={8} required />
        </label>

        {createMutation.isError && <p className="form-error">তৈরি করা যায়নি — slug হয়তো আগে থেকেই আছে।</p>}

        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "প্রকাশ করো"}
        </button>
      </form>
    </div>
  );
}