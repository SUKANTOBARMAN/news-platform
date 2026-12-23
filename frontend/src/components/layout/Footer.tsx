import { Link } from "react-router-dom";

import { useMenu } from "@/hooks/useSettings";

interface FooterProps {
  siteName: string;
  footerText: string | null;
}

export default function Footer({ siteName, footerText }: FooterProps) {
  const { data: footerMenu } = useMenu("footer-nav");

  return (
    <footer className="app-footer">
      {footerMenu && footerMenu.items.length > 0 && (
        <nav className="footer-nav">
          {footerMenu.items.map((item) => (
            <Link key={item.id} to={item.url ?? "#"}>
              {item.label}
            </Link>
          ))}
        </nav>
      )}
      <p>{footerText || `© ${new Date().getFullYear()} ${siteName} — সব অধিকার সংরক্ষিত`}</p>
    </footer>
  );
}