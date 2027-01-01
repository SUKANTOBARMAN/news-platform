export interface NavLink {
  to: string;
  label: string;
}

/** টপবার ও মোবাইল মেনুতে দেখানো সাইট-সেকশন */
export const SECTION_LINKS: NavLink[] = [
  { to: "/live", label: "লাইভ" },
  { to: "/podcasts", label: "পডকাস্ট" },
  { to: "/events", label: "ইভেন্ট" },
  { to: "/puzzles", label: "কুইজ" },
  { to: "/fact-checks", label: "ফ্যাক্ট-চেক" },
  { to: "/classifieds", label: "শ্রেণীবদ্ধ বিজ্ঞাপন" },
];

/** লগইন করা ইউজারের মেনু */
export const ACCOUNT_LINKS: NavLink[] = [
  { to: "/profile", label: "আমার প্রোফাইল" },
  { to: "/bookmarks", label: "বুকমার্ক" },
  { to: "/following", label: "ফলোয়িং" },
  { to: "/subscribe", label: "সাবস্ক্রিপশন" },
  { to: "/institutional-access", label: "প্রাতিষ্ঠানিক অ্যাক্সেস" },
  { to: "/support", label: "সাপোর্ট" },
  { to: "/submit-tip", label: "গোপনীয় টিপ পাঠান" },
  { to: "/security", label: "নিরাপত্তা ও সেশন" },
  { to: "/privacy", label: "গোপনীয়তা ও ডেটা" },
];