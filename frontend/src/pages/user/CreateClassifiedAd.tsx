import { useState } from "react";
import "@/pages/public/misc.css"
import CoverPicker from "@/components/common/CoverPicker";
import { useClassifiedCategories, useCreateClassifiedAd } from "@/hooks/useClassifieds";

export default function CreateClassifiedAdPage() {
  const { data: categories } = useClassifiedCategories();
  const createMutation = useCreateClassifiedAd();

  const [formData, setFormData] = useState({
    category_id: 0,
    title: "",
    description: "",
    price: "" as string | number,
    location: "",
    phone: "",
  });

  const [cover, setCover] = useState<File | null>(null);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: name === "category_id" ? Number(value) : value });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate({
      category_id: formData.category_id,
      title: formData.title,
      description: formData.description,
      price: formData.price ? Number(formData.price) : undefined,
      location: formData.location || undefined,
      contact_info: { phone: formData.phone },
      cover,
    });
  }

  return (
    <div className="admin-form-page">
      <h2>নতুন বিজ্ঞাপন পোস্ট করো</h2>
      <form onSubmit={handleSubmit} className="admin-form">
        <label>
          ক্যাটাগরি
          <select name="category_id" value={formData.category_id} onChange={handleChange} required>
            <option value={0}>-- বেছে নাও --</option>
            {categories?.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          শিরোনাম
          <input name="title" value={formData.title} onChange={handleChange} required />
        </label>
        <label>
          বিবরণ
          <textarea
            name="description"
            value={formData.description}
            onChange={handleChange}
            rows={4}
            required
          />
        </label>
        <label>
          দাম (ঐচ্ছিক)
          <input type="number" name="price" value={formData.price} onChange={handleChange} />
        </label>
        <label>
          অবস্থান (ঐচ্ছিক)
          <input name="location" value={formData.location} onChange={handleChange} />
        </label>
        <label>
          ফোন নাম্বার
          <input name="phone" value={formData.phone} onChange={handleChange} required />
        </label>

        <CoverPicker file={cover} onChange={setCover} label="ছবি (ঐচ্ছিক)" />

        {createMutation.isError && <p className="form-error">পোস্ট করা যায়নি।</p>}

        <button
          type="submit"
          className="btn-primary"
          disabled={createMutation.isPending || formData.category_id === 0}
        >
          {createMutation.isPending ? "পোস্ট হচ্ছে..." : "পোস্ট করো"}
        </button>
      </form>
    </div>
  );
}