import AdminShell from "@/layouts/AdminShell";
import { JOURNALIST_NAV_GROUPS } from "@/layouts/journalistNavGroups";
import { useCurrentUser } from "@/hooks/useAuth";
import "@/layouts/admin.css"; // অ্যাডমিনের সাথে একই শেল ও স্টাইল

export default function JournalistLayout() {
  const { data: user } = useCurrentUser();
  // journalist হলে "রিভিউ" গ্রুপ (অন্যের লেখা রিভিউ) দেখানো হয় না
  const groups = user?.is_journalist ? JOURNALIST_NAV_GROUPS.filter((g) => g.id !== "review") : JOURNALIST_NAV_GROUPS;
  return <AdminShell brand="নিউজরুম" homeTo="/editorial" groups={groups} newTo="/editorial/articles/new" newLabel="লিখুন" />;
}
