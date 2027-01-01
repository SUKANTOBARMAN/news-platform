import { useState } from "react";

import AdminDrawer from "@/components/admin/AdminDrawer";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useToast } from "@/components/common/UiFeedback";
import { useAdZones, useCreateAdZone } from "@/hooks/admin/useAdsAdmin";

export default function AdZonesIndexPage() {
  const { data: zones, isLoading, isError, refetch } = useAdZones();
  const createMutation = useCreateAdZone();
  const toast = useToast();

  const [drawer, setDrawer] = useState(false);
  const [zoneName, setZoneName] = useState("");
  const [slug, setSlug] = useState("");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { zoneName, slug, width: width ? Number(width) : undefined, height: height ? Number(height) : undefined },
      {
        onSuccess: () => {
          setZoneName("");
          setSlug("");
          setWidth("");
          setHeight("");
          setDrawer(false);
          toast.success("জোন তৈরি হয়েছে");
        },
      },
    );
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const list = zones ?? [];

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            বিজ্ঞাপন জোন<span className="count">{list.length.toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>সাইটের কোথায় কোন মাপের বিজ্ঞাপন বসবে</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setDrawer(true)}>
          + নতুন জোন
        </button>
      </div>

      {list.length === 0 ? (
        <EmptyState title="এখনো কোনো জোন নেই" hint="প্রথম জোন তৈরি করুন।" />
      ) : (
        <div className="data-cards">
          {list.map((z) => {
            const w = z.width ?? 0;
            const h = z.height ?? 0;
            const scale = w && h ? Math.min(220 / w, 90 / h) : 0;
            return (
              <div key={z.id} className="data-card">
                <div className="zone-preview">
                  {scale ? (
                    <span style={{ width: Math.max(40, w * scale), height: Math.max(20, h * scale) }}>
                      {w}×{h}
                    </span>
                  ) : (
                    <span style={{ width: 120, height: 50 }}>মাপ নেই</span>
                  )}
                </div>
                <div className="data-card-top">
                  <div className="cell-stack">
                    <b>{z.zone_name}</b>
                    <span className="code-pill">{z.slug}</span>
                  </div>
                  <span className={`st-badge ${z.is_active ? "is-ok" : ""}`}>{z.is_active ? "সক্রিয়" : "বন্ধ"}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AdminDrawer open={drawer} title="নতুন বিজ্ঞাপন জোন" onClose={() => setDrawer(false)}>
        <form onSubmit={handleCreate} className="admin-form ad-zone-form">
          <label>
            জোনের নাম
            <input value={zoneName} onChange={(e) => setZoneName(e.target.value)} placeholder="Homepage Hero" required />
          </label>
          <label>
            Slug
            <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="homepage-hero" required />
            <small className="field-hint">ইংরেজি ছোট হাতের অক্ষর ও হাইফেন</small>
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
          {createMutation.isError && <p className="form-error">তৈরি করা যায়নি — slug হয়তো আগে থেকেই আছে।</p>}
          <div className="drawer-actions">
            <button type="button" className="btn-secondary" onClick={() => setDrawer(false)}>
              বাতিল
            </button>
            <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
              {createMutation.isPending ? "তৈরি হচ্ছে..." : "জোন তৈরি করুন"}
            </button>
          </div>
        </form>
      </AdminDrawer>
    </div>
  );
}
