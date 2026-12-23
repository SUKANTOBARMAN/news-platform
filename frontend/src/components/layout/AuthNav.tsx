import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";

import NotificationBell from "@/components/common/NotificationBell";
import { ACCOUNT_LINKS } from "@/components/layout/navLinks";
import { useCurrentUser, useLogout } from "@/hooks/useAuth";

export default function AuthNav() {
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleMouseDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  if (!user) {
    return (
      <div className="hd-auth">
        <Link to="/login" className="hd-login-link">
          লগইন
        </Link>
        <Link to="/register" className="hd-btn-primary hd-desktop">
          রেজিস্ট্রেশন
        </Link>
      </div>
    );
  }

  // ধারণা: সাংবাদিক অথবা কোনো রোল থাকলে স্টাফ; রোলের নামে "admin" থাকলে অ্যাডমিন
  const isStaff = user.is_journalist || user.roles.length > 0;
  const isAdmin = user.roles.some((role) => role.name.toLowerCase().includes("admin"));

  return (
    <div className="hd-auth">
      <NotificationBell />

      <div className="hd-user" ref={containerRef}>
        <button
          type="button"
          className="hd-user-trigger"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-haspopup="menu"
        >
          <span className="hd-avatar">{user.first_name.charAt(0) || "?"}</span>
          <span className="hd-user-name hd-desktop">{user.first_name}</span>
          <ChevronDown size={14} className="hd-desktop" />
        </button>

        {open && (
          <div className="hd-user-dropdown" role="menu">
            <div className="hd-user-dropdown-head">
              <strong>
                {user.first_name} {user.last_name}
              </strong>
              {user.email && <span>{user.email}</span>}
            </div>

            {(isStaff || isAdmin) && (
              <div className="hd-user-dropdown-group">
                {isStaff && (
                  <Link to="/editorial" onClick={() => setOpen(false)}>
                    নিউজরুম
                  </Link>
                )}
                {isAdmin && (
                  <Link to="/admin" onClick={() => setOpen(false)}>
                    অ্যাডমিন প্যানেল
                  </Link>
                )}
              </div>
            )}

            <div className="hd-user-dropdown-group">
              {ACCOUNT_LINKS.map((link) => (
                <Link key={link.to} to={link.to} onClick={() => setOpen(false)}>
                  {link.label}
                </Link>
              ))}
            </div>

            <button
              type="button"
              className="hd-user-logout"
              onClick={() => {
                setOpen(false);
                logout();
              }}
            >
              লগআউট
            </button>
          </div>
        )}
      </div>
    </div>
  );
}