import { useState } from "react";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useAdZones, useCreateAdZone } from "@/hooks/admin/useAdsAdmin";

export default function AdZonesIndexPage() {
  const { data: zones, isLoading, isError } = useAdZones();
  const createMutation = useCreateAdZone();

  const [zoneName, setZoneName] = useState("");
  const [slug, setSlug] = useState("");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      {
        zoneName,
        slug,
        width: width ? Number(width) : undefined,
        height: height ? Number(height) : undefined,
      },
      {
        onSuccess: () => {
          setZoneName("");
          setSlug("");
          setWidth("");
          setHeight("");
        },
      },
    );
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>বিজ্ঞাপন জোন</h2>

      <form onSubmit={handleCreate} className="admin-form ad-zone-form">
        <label>
          জোনের নাম
          <input value={zoneName} onChange={(e) => setZoneName(e.target.value)} placeholder="Homepage Hero" required />
        </label>
        <label>
          Slug
          <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="homepage-hero" required />
        </label>
        <div className="dimension-row">
          <label>
            প্রস্থ (px)
            <input type="number" value={width} onChange={(e) => setWidth(e.target.value)} />
          </label>
          <label>
            উচ্চতা (px)
            <input type="number" value={height} onChange={(e) => setHeight(e.target.value)} />
          </label>
        </div>
        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "+ জোন তৈরি করো"}
        </button>
      </form>

      {createMutation.isError && <p className="form-error">তৈরি করা যায়নি — slug হয়তো আগে থেকেই আছে।</p>}

      <table className="admin-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>নাম</th>
            <th>Slug</th>
            <th>সাইজ</th>
          </tr>
        </thead>
        <tbody>
          {zones?.map((zone) => (
            <tr key={zone.id}>
              <td>{zone.id}</td>
              <td>{zone.zone_name}</td>
              <td>
                <code>{zone.slug}</code>
              </td>
              <td>
                {zone.width && zone.height ? `${zone.width}×${zone.height}` : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {zones?.length === 0 && <p>এখনো কোনো জোন তৈরি করা হয়নি।</p>}
    </div>
  );
}