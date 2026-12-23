import { Outlet } from "react-router-dom";
import "@/layouts/admin.css";

import AdminSidebar from "@/layouts/AdminSidebar";

/**
 * AdminLayout এখন শুধু কম্পোজিশন করে -- আসল sidebar গ্রুপিং, expand/collapse
 * state, active-link হাইলাইট সব AdminSidebar.tsx আর adminNavGroups.ts-এ।
 * নতুন অ্যাডমিন পেজ যোগ করার সময় শুধু adminNavGroups.ts-এ একটা লাইন যোগ করবে।
 */
export default function AdminLayout() {
  return (
    <div className="admin-shell">
      <AdminSidebar />
      <main className="admin-content">
        <Outlet />
      </main>
    </div>
  );
}