import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAdZones, useCreateAdCampaign } from "@/hooks/admin/useAdsAdmin";

export default function AdCampaignCreatePage() {
  const { data: zones } = useAdZones();
  const createMutation = useCreateAdCampaign();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    title: "",
    client_name: "",
    ad_zone_id: 0,
    target_url: "",
    start_date: "",
    end_date: "",
    total_budget: "" as string | number,
  });

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: name === "ad_zone_id" ? Number(value) : value });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      {
        ...formData,
        total_budget: formData.total_budget ? Number(formData.total_budget) : undefined,
      },
      { onSuccess: () => navigate("/admin/ad-campaigns") },
    );
  }

  return (
    <div className="admin-form-page">
      <div className="admin-form-header">
        <h2>নতুন বিজ্ঞাপন ক্যাম্পেইন</h2>
        <Link to="/admin/ad-campaigns">← তালিকায় ফিরে যাও</Link>
      </div>

      <form onSubmit={handleSubmit} className="admin-form">
        <label>
          ক্যাম্পেইনের শিরোনাম
          <input name="title" value={formData.title} onChange={handleChange} required />
        </label>
        <label>
          ক্লায়েন্টের নাম
          <input name="client_name" value={formData.client_name} onChange={handleChange} required />
        </label>
        <label>
          বিজ্ঞাপন জোন
          <select name="ad_zone_id" value={formData.ad_zone_id} onChange={handleChange} required>
            <option value={0}>-- বেছে নাও --</option>
            {zones?.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.zone_name}
              </option>
            ))}
          </select>
        </label>
        <label>
          টার্গেট URL
          <input name="target_url" value={formData.target_url} onChange={handleChange} required />
        </label>
        <label>
          শুরুর তারিখ
          <input type="date" name="start_date" value={formData.start_date} onChange={handleChange} required />
        </label>
        <label>
          শেষের তারিখ
          <input type="date" name="end_date" value={formData.end_date} onChange={handleChange} required />
        </label>
        <label>
          মোট বাজেট (ঐচ্ছিক, খালি রাখলে সীমাহীন)
          <input
            type="number"
            name="total_budget"
            value={formData.total_budget}
            onChange={handleChange}
          />
        </label>

        {createMutation.isError && <p className="form-error">তৈরি করা যায়নি।</p>}

        <button
          type="submit"
          className="btn-primary"
          disabled={createMutation.isPending || formData.ad_zone_id === 0}
        >
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "ক্যাম্পেইন তৈরি করো"}
        </button>
      </form>
    </div>
  );
}