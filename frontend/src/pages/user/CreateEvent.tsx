import { useState } from "react";
import "@/pages/public/misc.css"
import CoverPicker from "@/components/common/CoverPicker";
import { useCreateEvent } from "@/hooks/useEvents";

export default function CreateEventPage() {
  const createMutation = useCreateEvent();

  const [cover, setCover] = useState<File | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    slug: "",
    start_time: "",
    end_time: "",
    venue_name: "",
    is_virtual: false,
  });

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const { name, value, type } = e.target;
    setFormData({ ...formData, [name]: type === "checkbox" ? e.target.checked : value });
  }

  function generateSlug() {
    const slug = formData.title.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-");
    setFormData({ ...formData, slug });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate({ ...formData, cover });
  }

  return (
    <div className="admin-form-page">
      <h2>নতুন ইভেন্ট আয়োজন করো</h2>
      <form onSubmit={handleSubmit} className="admin-form">
        <label>
          শিরোনাম
          <input name="title" value={formData.title} onChange={handleChange} required />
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
          শুরুর সময়
          <input
            type="datetime-local"
            name="start_time"
            value={formData.start_time}
            onChange={handleChange}
            required
          />
        </label>
        <label>
          শেষের সময়
          <input
            type="datetime-local"
            name="end_time"
            value={formData.end_time}
            onChange={handleChange}
            required
          />
        </label>
        <label>
          ভেন্যু (ঐচ্ছিক)
          <input name="venue_name" value={formData.venue_name} onChange={handleChange} />
        </label>
        <label className="checkbox-label">
          <input
            type="checkbox"
            name="is_virtual"
            checked={formData.is_virtual}
            onChange={handleChange}
          />
          ভার্চুয়াল ইভেন্ট
        </label>

        <CoverPicker file={cover} onChange={setCover} />

        {createMutation.isError && <p className="form-error">তৈরি করা যায়নি — slug হয়তো আগে থেকেই আছে।</p>}

        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "ইভেন্ট তৈরি করো"}
        </button>
      </form>
    </div>
  );
}