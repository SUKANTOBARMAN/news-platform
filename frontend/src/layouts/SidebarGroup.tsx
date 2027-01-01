import { Link, useLocation } from "react-router-dom";

import type { SidebarNavGroup } from "@/layouts/sidebarTypes";

interface SidebarGroupProps {
  group: SidebarNavGroup;
  isOpen: boolean;
  onToggle: () => void;
}

export default function SidebarGroup({ group, isOpen, onToggle }: SidebarGroupProps) {
  const location = useLocation();

  return (
    <div className="sidebar-group">
      <button className="sidebar-group-header" onClick={onToggle}>
        <span>{group.label}</span>
        <span className={`sidebar-group-arrow ${isOpen ? "sidebar-group-arrow-open" : ""}`}>▾</span>
      </button>

      {isOpen && (
        <div className="sidebar-group-links">
          {group.links.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={`sidebar-link ${location.pathname === link.to ? "sidebar-link-active" : ""}`}
            >
              {link.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}