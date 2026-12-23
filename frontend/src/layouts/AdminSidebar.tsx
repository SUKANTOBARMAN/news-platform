import { useState } from "react";
import { Link, useLocation } from "react-router-dom";

import { ADMIN_NAV_GROUPS } from "@/layouts/adminNavGroups";
import SidebarGroup from "@/layouts/SidebarGroup";

/**
 * বর্তমান URL অনুযায়ী যে গ্রুপে active লিংক আছে সেটা ডিফল্টভাবে খোলা থাকে,
 * বাকিগুলো বন্ধ -- এতে প্রথম লোডেই ইউজার বুঝতে পারে সে এখন কোথায় আছে,
 * আর sidebar-ও অগোছালো লম্বা থাকে না।
 */
function getInitialOpenGroups(pathname: string): Set<string> {
  const matchingGroup = ADMIN_NAV_GROUPS.find((group) =>
    group.links.some((link) => pathname.startsWith(link.to)),
  );
  return matchingGroup ? new Set([matchingGroup.id]) : new Set();
}

export default function AdminSidebar() {
  const location = useLocation();
  const [openGroups, setOpenGroups] = useState<Set<string>>(() =>
    getInitialOpenGroups(location.pathname),
  );

  function toggleGroup(groupId: string) {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  }

  return (
    <aside className="admin-sidebar">
      <Link to="/" className="admin-logo">
        নিউজ প্ল্যাটফর্ম
      </Link>

      <Link
        to="/admin"
        className={`sidebar-dashboard-link ${location.pathname === "/admin" ? "sidebar-link-active" : ""}`}
      >
        ড্যাশবোর্ড
      </Link>

      <nav className="admin-nav-groups">
        {ADMIN_NAV_GROUPS.map((group) => (
          <SidebarGroup
            key={group.id}
            group={group}
            isOpen={openGroups.has(group.id)}
            onToggle={() => toggleGroup(group.id)}
          />
        ))}
      </nav>
    </aside>
  );
}