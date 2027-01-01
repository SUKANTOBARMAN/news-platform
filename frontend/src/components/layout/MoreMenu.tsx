import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { SECTION_LINKS } from "@/components/layout/navLinks";

export default function MoreMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="more-menu-container" ref={containerRef}>
      <button className="more-menu-trigger" onClick={() => setIsOpen(!isOpen)}>
        আরও ▾
      </button>
      {isOpen && (
        <div className="more-menu-dropdown">
          {SECTION_LINKS.map((link) => (
            <Link key={link.to} to={link.to} onClick={() => setIsOpen(false)}>
              {link.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}