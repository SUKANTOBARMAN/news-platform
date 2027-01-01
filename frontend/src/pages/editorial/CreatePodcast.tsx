import { useState } from "react";

import CoverPicker from "@/components/common/CoverPicker";
import { useCreatePodcast } from "@/hooks/useMultimedia";

export default function CreatePodcastPage() {
  const createMutation = useCreatePodcast();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [cover, setCover] = useState<File | null>(null);

  function generateSlug() {
    setSlug(title.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-"));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate({ title, slug, description: description || undefined, cover });
  }

  return (
    <div className="admin-form-page">
      <h2>নতুন পডকাস্ট শুরু করো</h2>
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
          বিবরণ (ঐচ্ছিক)
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
        </label>

        <CoverPicker file={cover} onChange={setCover} label="পডকাস্টের কভার" />

        {createMutation.isError && <p className="form-error">তৈরি করা যায়নি — slug হয়তো আগে থেকেই আছে।</p>}

        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "তৈরি করো"}
        </button>
      </form>
    </div>
  );
}