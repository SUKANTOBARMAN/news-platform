import { useState } from "react";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";

import { useCreatePlan } from "@/hooks/admin/usePlansAdmin";

const AVAILABLE_FEATURES = ["unlimited_articles", "no_ads", "podcast_access", "epaper_access"];

export default function PlanCreatePage() {
  const createMutation = useCreatePlan();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    price: 0,
    billing_cycle: "monthly",
    trial_days: 0,
    free_articles_per_month: "" as string | number,
  });
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value, type } = e.target;
    setFormData({ ...formData, [name]: type === "number" ? Number(value) : value });
  }

  function toggleFeature(feature: string) {
    setSelectedFeatures((prev) =>
      prev.includes(feature) ? prev.filter((f) => f !== feature) : [...prev, feature],
    );
  }

  function generateSlug() {
    const slug = formData.name.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-");
    setFormData({ ...formData, slug });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      {
        ...formData,
        free_articles_per_month: formData.free_articles_per_month
          ? Number(formData.free_articles_per_month)
          : null,
        features: selectedFeatures,
      },
      { onSuccess: () => navigate("/admin/plans") },
    );
  }

  return (
    <div className="admin-form-page">
      <div className="admin-form-header">
        <h2>নতুন প্ল্যান</h2>
        <Link to="/admin/plans">← তালিকায় ফিরে যাও</Link>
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
          দাম (টাকা)
          <input type="number" name="price" value={formData.price} onChange={handleChange} required />
        </label>
        <label>
          বিলিং সাইকেল
          <select name="billing_cycle" value={formData.billing_cycle} onChange={handleChange}>
            <option value="monthly">মাসিক</option>
            <option value="quarterly">ত্রৈমাসিক</option>
            <option value="annual">বার্ষিক</option>
            <option value="lifetime">লাইফটাইম</option>
          </select>
        </label>
        <label>
          ট্রায়াল দিন
          <input type="number" name="trial_days" value={formData.trial_days} onChange={handleChange} />
        </label>
        <label>
          মাসে ফ্রি আর্টিকেল (ঐচ্ছিক, খালি রাখলে unlimited)
          <input
            type="number"
            name="free_articles_per_month"
            value={formData.free_articles_per_month}
            onChange={handleChange}
          />
        </label>

        <div>
          <p>ফিচার</p>
          <div className="tags-selector">
            {AVAILABLE_FEATURES.map((feature) => (
              <button
                key={feature}
                type="button"
                className={`tag-chip ${selectedFeatures.includes(feature) ? "tag-chip-selected" : ""}`}
                onClick={() => toggleFeature(feature)}
              >
                {feature.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        </div>

        {createMutation.isError && <p className="form-error">তৈরি করা যায়নি।</p>}

        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "তৈরি করো"}
        </button>
      </form>
    </div>
  );
}