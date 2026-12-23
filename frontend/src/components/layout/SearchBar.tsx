import { useState } from "react";
import { Search } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface SearchBarProps {
  className?: string;
  onSearched?: () => void;
}

export default function SearchBar({ className = "", onSearched }: SearchBarProps) {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim().length < 2) return;
    navigate(`/search?q=${encodeURIComponent(query.trim())}`);
    onSearched?.();
  }

  return (
    <form onSubmit={handleSubmit} className={`hd-search ${className}`} role="search">
      <Search size={16} className="hd-search-icon" />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="খবর খুঁজুন…"
        className="hd-search-input"
        aria-label="সার্চ"
      />
    </form>
  );
}