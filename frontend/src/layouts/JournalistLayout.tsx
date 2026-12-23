import { Outlet } from "react-router-dom";

import JournalistSidebar from "@/layouts/JournalistSidebar";
import "@/layouts/admin.css"; // একই sidebar visual style পুনর্ব্যবহার করা হচ্ছে

export default function JournalistLayout() {
  return (
    <div className="admin-shell">
      <JournalistSidebar />
      <main className="admin-content">
        <Outlet />
      </main>
    </div>
  );
}