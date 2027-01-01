import { Link } from "react-router-dom";

import { SECTION_LINKS } from "@/components/layout/navLinks";

export default function TopBar() {
  const today = new Date().toLocaleDateString("bn-BD", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="hd-topbar hd-desktop">
      <div className="hd-container hd-topbar-inner">
        <span className="hd-date">{today}</span>
        <nav className="hd-topbar-links" aria-label="সাইট সেকশন">
          {SECTION_LINKS.map((link) => (
            <Link key={link.to} to={link.to}>
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}