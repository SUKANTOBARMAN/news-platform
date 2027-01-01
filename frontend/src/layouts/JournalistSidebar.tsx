import { useState } from "react";
import { Link, useLocation } from "react-router-dom";

import SidebarGroup from "@/layouts/SidebarGroup";
import { JOURNALIST_NAV_GROUPS } from "@/layouts/journalistNavGroups";
import { useCurrentUser } from "@/hooks/useAuth";
import type { SidebarNavGroup } from "@/layouts/sidebarTypes";

function getInitialOpenGroups(pathname: string, groups: SidebarNavGroup[]): Set<string> {
  const matchingGroup = groups.find((group) => group.links.some((link) => pathname.startsWith(link.to)));
  return matchingGroup ? new Set([matchingGroup.id]) : new Set();
}

export default function JournalistSidebar() {
  const location = useLocation();
  const { data: currentUser } = useCurrentUser();

  // journalist হলে "রিভিউ" গ্রুপ (অন্য কারো লেখা রিভিউ করার জায়গা) দেখানো হয় না
  const visibleGroups = currentUser?.is_journalist
    ? JOURNALIST_NAV_GROUPS.filter((g) => g.id !== "review").map((g) => ({
        ...g,
        links: g.links.filter((l) => l.to !== "/editorial/newsroom/assignments" && l.to !== "/editorial/newsroom/desks"),
      }))
    : JOURNALIST_NAV_GROUPS;

  const [openGroups, setOpenGroups] = useState<Set<string>>(() =>
    getInitialOpenGroups(location.pathname, visibleGroups),
  );

  function toggleGroup(groupId: string) {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      next.has(groupId) ? next.delete(groupId) : next.add(groupId);
      return next;
    });
  }

  return (
    <aside className="admin-sidebar">
      <Link to="/" className="admin-logo">
        নিউজরুম
      </Link>

      <Link
        to="/editorial"
        className={`sidebar-dashboard-link ${location.pathname === "/editorial" ? "sidebar-link-active" : ""}`}
      >
        ড্যাশবোর্ড
      </Link>

      <nav className="admin-nav-groups">
        {visibleGroups.map((group) => (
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