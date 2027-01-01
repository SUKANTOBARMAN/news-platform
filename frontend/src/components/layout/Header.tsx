import { useState } from "react";

import AuthNav from "@/components/layout/AuthNav";
import CategoryNav from "@/components/layout/CategoryNav";
import Logo from "@/components/layout/Logo";
import MobileMenu from "@/components/layout/MobileMenu";
import MobileMenuToggle from "@/components/layout/MobileMenuToggle";
import SearchBar from "@/components/layout/SearchBar";
import SearchOverlay from "@/components/layout/SearchOverlay";
import ThemeToggle from "@/components/common/ThemeToggle";
import TopBar from "@/components/layout/TopBar";
import "@/components/layout/layout.css";

interface HeaderProps {
  siteName: string;
  tagline?: string | null;
}

/** নিউজপেপার মাস্টহেড: ওপরে তারিখ-বার, মাঝে নামফলক, নিচে সেকশন-নেভ */
export default function Header({ siteName, tagline }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="hd-root">
      <TopBar />

      <div className="hd-main">
        <div className="hd-container hd-main-grid">
          <div className="hd-main-left">
            <MobileMenuToggle isOpen={menuOpen} onToggle={() => setMenuOpen((v) => !v)} />
            <div className="hd-desktop">
              <SearchBar />
            </div>
          </div>

          <div className="hd-brand">
            <Logo siteName={siteName} />
            {tagline && <p className="hd-tagline">{tagline}</p>}
          </div>

          <div className="hd-main-right">
            <SearchOverlay />
            <ThemeToggle />
            <AuthNav />
          </div>
        </div>
      </div>

      <CategoryNav />
      <MobileMenu isOpen={menuOpen} onClose={() => setMenuOpen(false)} />
    </header>
  );
}
