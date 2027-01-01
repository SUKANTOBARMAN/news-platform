import type { SidebarNavGroup } from "@/layouts/sidebarTypes";

/**
 * Journalist ও Editor/Admin উভয়ের জন্য একই sidebar কম্পোনেন্ট ব্যবহার হবে,
 * শুধু "রিভিউ" গ্রুপ শর্তসাপেক্ষে দেখানো হবে (JournalistSidebar.tsx-এ
 * is_journalist চেক করে ফিল্টার করা হয়)।
 */
export const JOURNALIST_NAV_GROUPS: SidebarNavGroup[] = [
  {
    id: "content",
    label: "কনটেন্ট",
    links: [
      { to: "/editorial/articles", label: "আমার লেখা" },
      { to: "/editorial/articles/new", label: "নতুন আর্টিকেল" },
      { to: "/editorial/media", label: "মিডিয়া লাইব্রেরি" },
    ],
  },
  {
    id: "review",
    label: "রিভিউ",
    links: [{ to: "/editorial/review-queue", label: "রিভিউ কিউ" }],
  },
  {
    id: "newsroom",
    label: "নিউজরুম",
    links: [
      { to: "/editorial/newsroom/desks", label: "ডেস্ক" },
      { to: "/editorial/newsroom/pitches", label: "স্টোরি পিচ" },
      { to: "/editorial/newsroom/my-assignments", label: "আমার অ্যাসাইনমেন্ট" },
      { to: "/editorial/newsroom/assignments", label: "অ্যাসাইনমেন্ট বোর্ড" },
    ],
  },
  {
    id: "multimedia",
    label: "মাল্টিমিডিয়া",
    links: [
      { to: "/podcasts/new", label: "নতুন পডকাস্ট" },
      { to: "/live/new", label: "লাইভ কভারেজ" },
    ],
  },
  {
    id: "integrity",
    label: "ইন্টিগ্রিটি",
    links: [
      { to: "/editorial/factchecks", label: "ফ্যাক্ট-চেক" },
      { to: "/editorial/factchecks/new", label: "নতুন ফ্যাক্ট-চেক" },
    ],
  },
];