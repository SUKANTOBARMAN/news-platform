import ThemeToggle from "@/components/common/ThemeToggle";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import {
  ChevronDown,
  FileText,
  Folder,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MoreHorizontal,
  Newspaper,
  Plug,
  Plus,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  Mic,
  LifeBuoy,
  X,
  type LucideIcon,
} from "lucide-react";

import { useCurrentUser, useLogout } from "@/hooks/useAuth";
import { useTableLabels } from "@/hooks/useTableLabels";
import type { SidebarNavGroup } from "@/layouts/sidebarTypes";

type IconType = LucideIcon;

/** গ্রুপের id অনুযায়ী আইকন; অজানা id হলে Folder। */
const GROUP_ICONS: Record<string, IconType> = {
  content: FileText,
  users: Users,
  monetization: Wallet,
  ads: Megaphone,
  support: LifeBuoy,
  integrations: Plug,
  system: Settings,
  review: ShieldCheck,
  newsroom: Newspaper,
  multimedia: Mic,
  integrity: ShieldCheck,
};

export interface AdminShellProps {
  brand: string;
  /** ড্যাশবোর্ডের URL, যেমন /admin বা /editorial */
  homeTo: string;
  groups: SidebarNavGroup[];
  /** মোবাইলের নিচের বারে "নতুন" বাটনের গন্তব্য */
  newTo: string;
  newLabel?: string;
}

function isMatch(pathname: string, to: string) {
  return pathname === to || pathname.startsWith(to + "/");
}

export default function AdminShell({ brand, homeTo, groups, newTo, newLabel = "নতুন" }: AdminShellProps) {
  const { pathname } = useLocation();
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const mainRef = useRef<HTMLElement>(null);
  useTableLabels(mainRef);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());

  // সবচেয়ে লম্বা মিলে যাওয়া লিংকই active (যেমন /circulation বনাম /circulation/invoices)
  const activeLink = useMemo(() => {
    let best = "";
    for (const g of groups) for (const l of g.links) if (isMatch(pathname, l.to) && l.to.length > best.length) best = l.to;
    return best;
  }, [groups, pathname]);

  const activeGroupId = groups.find((g) => g.links.some((l) => l.to === activeLink))?.id;

  // পেজ বদলালে ড্রয়ার বন্ধ, আর active গ্রুপ খোলা
  useEffect(() => {
    setDrawerOpen(false);
    if (activeGroupId) setOpenGroups((prev) => (prev.has(activeGroupId) ? prev : new Set(prev).add(activeGroupId)));
  }, [pathname, activeGroupId]);

  // ড্রয়ার খোলা থাকলে পেছনের স্ক্রল বন্ধ + Esc দিয়ে বন্ধ
  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  function toggleGroup(id: string) {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const fullName = user ? `${user.first_name} ${user.last_name}`.trim() : "";
  const initial = (fullName || "অ").charAt(0);
  const homeActive = pathname === homeTo;
  const firstGroup = groups[0];

  return (
    <div className="admin-shell">
      {/* মোবাইল টপ বার */}
      <header className="admin-topbar">
        <button type="button" className="admin-icon-btn" aria-label="মেনু খুলুন" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}>
          <Menu size={22} aria-hidden />
        </button>
        <Link to="/" className="admin-topbar-brand">{brand}</Link>
        <ThemeToggle />
        <span className="admin-avatar" aria-hidden>{initial}</span>
      </header>

      {drawerOpen && <div className="admin-backdrop" onClick={() => setDrawerOpen(false)} />}

      <aside className={`admin-sidebar ${drawerOpen ? "is-open" : ""}`} aria-label="অ্যাডমিন মেনু">
        <div className="admin-sidebar-head">
          <Link to="/" className="admin-logo">
            <span className="admin-logo-mark">প</span>
            <span className="admin-logo-text">{brand}</span>
          </Link>
          <button type="button" className="admin-icon-btn admin-drawer-close" aria-label="মেনু বন্ধ করুন" onClick={() => setDrawerOpen(false)}>
            <X size={22} aria-hidden />
          </button>
        </div>

        <Link to={homeTo} className={`admin-nav-item ${homeActive ? "is-active" : ""}`} title="ড্যাশবোর্ড">
          <LayoutDashboard size={19} aria-hidden />
          <span className="admin-nav-label">ড্যাশবোর্ড</span>
        </Link>

        {/* ডেস্কটপ + ড্রয়ার: পুরো মেনু */}
        <nav className="admin-nav-full">
          {groups.map((g) => {
            const Icon = GROUP_ICONS[g.id] ?? Folder;
            const open = openGroups.has(g.id);
            return (
              <div className="admin-group" key={g.id}>
                <button type="button" className="admin-group-head" aria-expanded={open} onClick={() => toggleGroup(g.id)}>
                  <Icon size={17} aria-hidden />
                  <span>{g.label}</span>
                  <ChevronDown size={15} aria-hidden className={`admin-chevron ${open ? "is-open" : ""}`} />
                </button>
                {open && (
                  <div className="admin-group-links">
                    {g.links.map((l) => (
                      <Link key={l.to} to={l.to} className={`admin-sublink ${l.to === activeLink ? "is-active" : ""}`}>
                        {l.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* ট্যাবলেট: শুধু আইকন রেল */}
        <nav className="admin-nav-rail" aria-label="দ্রুত মেনু">
          {groups.map((g) => {
            const Icon = GROUP_ICONS[g.id] ?? Folder;
            return (
              <Link key={g.id} to={g.links[0].to} title={g.label} aria-label={g.label} className={`admin-nav-item ${g.id === activeGroupId ? "is-active" : ""}`}>
                <Icon size={19} aria-hidden />
              </Link>
            );
          })}
        </nav>

        <div className="admin-sidebar-foot">
          <span className="admin-avatar" aria-hidden>{initial}</span>
          <div className="admin-user-meta">
            <strong>{fullName || "ব্যবহারকারী"}</strong>
            <span>{user?.roles?.[0]?.name ?? "স্টাফ"}</span>
          </div>
          <ThemeToggle className="in-sidebar" />
          <button type="button" className="admin-icon-btn admin-logout" aria-label="লগআউট" title="লগআউট" onClick={logout}>
            <LogOut size={18} aria-hidden />
          </button>
        </div>
      </aside>

      <main className="admin-content" ref={mainRef}>
        <Outlet />
      </main>

      {/* মোবাইল নিচের ট্যাব বার */}
      <nav className="admin-tabbar" aria-label="প্রধান নেভিগেশন">
        <Link to={homeTo} className={homeActive ? "is-active" : ""}>
          <LayoutDashboard size={21} aria-hidden />
          <span>হোম</span>
        </Link>
        {firstGroup && (
          <Link to={firstGroup.links[0].to} className={firstGroup.id === activeGroupId ? "is-active" : ""}>
            {(() => {
              const I = GROUP_ICONS[firstGroup.id] ?? Folder;
              return <I size={21} aria-hidden />;
            })()}
            <span>{firstGroup.label}</span>
          </Link>
        )}
        <Link to={newTo} className="admin-tab-new">
          <Plus size={21} aria-hidden />
          <span>{newLabel}</span>
        </Link>
        <Link to="/" >
          <Newspaper size={21} aria-hidden />
          <span>সাইট</span>
        </Link>
        <button type="button" onClick={() => setDrawerOpen(true)}>
          <MoreHorizontal size={21} aria-hidden />
          <span>আরও</span>
        </button>
      </nav>
    </div>
  );
}
