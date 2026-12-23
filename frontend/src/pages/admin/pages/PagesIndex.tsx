// import { useState } from "react";
import { Link } from "react-router-dom";
import "@/pages/admin/adminExtras.css"

// import { useAllSettings } from "@/hooks/admin/useSettingsAdmin";
import { usePage } from "@/hooks/useSettings";

/**
 * নোট: backend-এ "সব পেজের লিস্ট" দেখানোর কোনো admin endpoint নেই (শুধু
 * create/update/slug-দিয়ে-get আছে) -- তাই এখানে known slug-গুলো হার্ডকোড
 * করে দেখানো হচ্ছে। ভবিষ্যতে backend-এ GET /admin/settings/pages যোগ হলে
 * এটা dynamic করা যাবে।
 */
const KNOWN_SLUGS = ["about-us", "privacy-policy", "terms-of-service", "contact"];

export default function PagesIndexPage() {
  return (
    <div className="admin-index-page">
      <div className="admin-index-header">
        <h2>স্ট্যাটিক পেজ</h2>
        <Link to="/admin/pages/new" className="btn-primary">
          + নতুন পেজ
        </Link>
      </div>

      <div className="known-pages-list">
        {KNOWN_SLUGS.map((slug) => (
          <PageRow key={slug} slug={slug} />
        ))}
      </div>

      <p className="admin-hint">
        এই তালিকাটা সাধারণ কিছু পরিচিত slug দেখাচ্ছে — নতুন slug দিয়ে পেজ বানালে এখানে
        স্বয়ংক্রিয়ভাবে যোগ হবে না, সরাসরি `/admin/pages/&lt;slug&gt;/edit`-এ গিয়ে দেখো।
      </p>
    </div>
  );
}

function PageRow({ slug }: { slug: string }) {
  const { data: page, isError } = usePage(slug);
  if (isError) return null; // পেজটা এখনো তৈরি হয়নি

  return (
    <div className="page-row">
      <span>{page?.title ?? slug}</span>
      <code>{slug}</code>
      <Link to={`/page/${slug}`} target="_blank">
        দেখো
      </Link>
    </div>
  );
}