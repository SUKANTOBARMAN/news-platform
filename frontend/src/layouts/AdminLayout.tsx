import AdminShell from "@/layouts/AdminShell";
import { ADMIN_NAV_GROUPS } from "@/layouts/adminNavGroups";
import "@/layouts/admin.css";

/**
 * AdminLayout এখন শুধু AdminShell-এ সঠিক মেনু পাঠায়। নতুন অ্যাডমিন পেজ যোগ করতে
 * শুধু adminNavGroups.ts-এ একটা লাইন যোগ করলেই হবে।
 */
export default function AdminLayout() {
  return <AdminShell brand="নিউজ প্ল্যাটফর্ম" homeTo="/admin" groups={ADMIN_NAV_GROUPS} newTo="/editorial/articles/new" newLabel="নতুন" />;
}
