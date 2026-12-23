import AuthNav from "@/components/layout/AuthNav";
import CategoryNav from "@/components/layout/CategoryNav";
import Logo from "@/components/layout/Logo";
import SearchBar from "@/components/layout/SearchBar";
import "@/components/layout/layout.css";

interface HeaderProps {
  siteName: string;
}

export default function Header({ siteName }: HeaderProps) {
  return (
    <header className="app-header">
      <div className="header-top">
        <Logo siteName={siteName} />
        <SearchBar />
        <AuthNav />
      </div>
      <CategoryNav />
    </header>
  );
}