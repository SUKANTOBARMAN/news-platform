import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";

import { SECTION_LINKS } from "@/components/layout/navLinks";
import SearchBar from "@/components/layout/SearchBar";
import { useCurrentUser } from "@/hooks/useAuth";
import { useAllCategoriesTree } from "@/hooks/useTaxonomy";
import type { Category } from "@/types";

interface MobileMenuProps {
  isOpen: boolean;
  onClose: () => void;
}

const bySortOrder = (a: Category, b: Category) => a.sort_order - b.sort_order || a.id - b.id;

export default function MobileMenu({ isOpen, onClose }: MobileMenuProps) {
  const { data: user } = useCurrentUser();
  const { data: allCategories } = useAllCategoriesTree();
  const [expandedId, setExpandedId] = useState<number | null>(null);

  if (!isOpen) return null;

  const categories = allCategories ?? [];
  const topLevel = categories.filter((c) => c.parent_id === null).sort(bySortOrder);
  const childrenOf = (id: number) => categories.filter((c) => c.parent_id === id).sort(bySortOrder);

  return (
    <div className="hd-mobile-menu">
      <SearchBar onSearched={onClose} />

      <div>
        <p className="hd-mm-heading">বিভাগ</p>
        <div className="hd-mm-list">
          <div className="hd-mm-row">
            <Link to="/" className="hd-mm-link" onClick={onClose}>
              হোম
            </Link>
          </div>

          {topLevel.map((cat) => {
            const subs = childrenOf(cat.id);
            const isExpanded = expandedId === cat.id;
            return (
              <div key={cat.id}>
                <div className="hd-mm-row">
                  <Link to={`/category/${cat.slug}`} className="hd-mm-link" onClick={onClose}>
                    {cat.name}
                  </Link>
                  {subs.length > 0 && (
                    <button
                      type="button"
                      className="hd-mm-expand"
                      onClick={() => setExpandedId(isExpanded ? null : cat.id)}
                      aria-label={`${cat.name}-এর উপ-বিভাগ`}
                      aria-expanded={isExpanded}
                    >
                      <ChevronDown size={18} className={isExpanded ? "hd-chevron-open" : ""} />
                    </button>
                  )}
                </div>
                {isExpanded && (
                  <div className="hd-mm-subs">
                    {subs.map((sub) => (
                      <Link key={sub.id} to={`/category/${sub.slug}`} className="hd-mm-sub" onClick={onClose}>
                        {sub.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <p className="hd-mm-heading">আরও</p>
        <div className="hd-mm-sections">
          {SECTION_LINKS.map((link) => (
            <Link key={link.to} to={link.to} onClick={onClose}>
              {link.label}
            </Link>
          ))}
        </div>
      </div>

      {!user && (
        <div className="hd-mm-auth">
          <Link to="/login" onClick={onClose}>
            লগইন
          </Link>
          <Link to="/register" className="hd-mm-auth-primary" onClick={onClose}>
            রেজিস্ট্রেশন
          </Link>
        </div>
      )}
    </div>
  );
}