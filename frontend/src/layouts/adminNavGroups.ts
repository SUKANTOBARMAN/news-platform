import type { SidebarNavGroup } from "@/layouts/sidebarTypes";

export type AdminNavGroup = SidebarNavGroup;

/**
 * প্রতিটা গ্রুপ একটা collapsible সেকশন। নতুন অ্যাডমিন পেজ যোগ করার সময় শুধু
 * এখানে সঠিক গ্রুপে একটা লাইন যোগ করলেই sidebar-এ দেখা যাবে -- আলাদা কোনো
 * কম্পোনেন্ট বদলাতে হবে না।
 */
export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: "content",
    label: "কনটেন্ট",
    links: [
      { to: "/admin/categories", label: "ক্যাটাগরি" },
      { to: "/admin/tags", label: "ট্যাগ" },
      { to: "/admin/pages", label: "স্ট্যাটিক পেজ" },
      { to: "/admin/menus", label: "মেনু" },
      { to: "/admin/institutionss", label: "প্রতিষ্ঠান (ক্যাম্পাস)" },
    ],
  },
  {
    id: "users",
    label: "ইউজার ও অ্যাক্সেস",
    links: [
      { to: "/admin/users", label: "ইউজার" },
      { to: "/admin/roles", label: "রোল" },
    ],
  },
  {
    id: "monetization",
    label: "মনিটাইজেশন",
    links: [
      { to: "/admin/plans", label: "প্ল্যান" },
      { to: "/admin/paywall-rules", label: "পেওয়াল রুল" },
      { to: "/admin/institutions", label: "প্রাতিষ্ঠানিক অ্যাকাউন্ট" },
      { to: "/admin/revenue", label: "রেভিনিউ" },
      { to: "/admin/circulation", label: "ফ্রিল্যান্সার চুক্তি" },
      { to: "/admin/circulation/invoices", label: "ইনভয়েস" },
    ],
  },
  {
    id: "ads",
    label: "বিজ্ঞাপন ও ক্লাসিফাইড",
    links: [
      { to: "/admin/ad-zones", label: "বিজ্ঞাপন জোন" },
      { to: "/admin/ad-campaigns", label: "বিজ্ঞাপন ক্যাম্পেইন" },
      { to: "/admin/classified-categories", label: "ক্লাসিফায়েড ক্যাটাগরি" },
    ],
  },
  {
    id: "support",
    label: "সাপোর্ট ও কমপ্লায়েন্স",
    links: [
      { to: "/admin/tickets", label: "সাপোর্ট টিকেট" },
      { to: "/admin/tips", label: "গোপনীয় টিপ" },
      { to: "/admin/deletion-requests", label: "GDPR ডিলিশন" },
      { to: "/admin/data-exports", label: "GDPR এক্সপোর্ট" },
      { to: "/admin/audit", label: "অডিট লগ ও রিসাইকেল বিন" },
      { to: "/admin/activity-logs", label: "অ্যাক্টিভিটি লগ" },
    ],
  },
  {
    id: "integrations",
    label: "ইন্টিগ্রেশন",
    links: [
      { to: "/admin/webhooks", label: "ওয়েবহুক" },
      { to: "/admin/social-accounts", label: "সোশ্যাল মিডিয়া" },
      { to: "/admin/syndication-partners", label: "সিন্ডিকেশন পার্টনার" },
    ],
  },
  {
    id: "system",
    label: "সিস্টেম",
    links: [
      { to: "/admin/settings", label: "সাইট সেটিংস" },
      { to: "/admin/flags", label: "ফিচার ফ্ল্যাগ" },
    ],
  },
];