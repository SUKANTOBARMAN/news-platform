import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { useAllCategoriesTree } from "@/hooks/useTaxonomy";
import type { Category } from "@/types";

/** পর্দার প্রস্থ অনুযায়ী নেভ বারে কয়টা ক্যাটাগরি দেখাবে; বাকিগুলো "আরও ▾"-এ যায় */
function getVisibleCount(): number {
  const width = window.innerWidth;
  if (width >= 1200) return 9;
  if (width >= 1000) return 7;
  return 5;
}

const bySortOrder = (a: Category, b: Category) => a.sort_order - b.sort_order || a.id - b.id;

export default function CategoryNav() {
  const { data: allCategories } = useAllCategoriesTree();
  const { pathname } = useLocation();
  const [visibleCount, setVisibleCount] = useState(getVisibleCount);

  useEffect(() => {
    const handleResize = () => setVisibleCount(getVisibleCount());
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const categories = allCategories ?? [];
  const topLevel = categories
    .filter((c) => c.parent_id === null && c.is_menu_item !== false)
    .sort(bySortOrder);
  const childrenOf = (id: number) =>
    categories
      .filter((c) => c.parent_id === id && c.is_menu_item !== false)
      .sort(bySortOrder);

  const visible = topLevel.slice(0, visibleCount);
  const overflow = topLevel.slice(visibleCount);

  const isActive = (cat: Category) =>
    pathname === `/category/${cat.slug}` ||
    childrenOf(cat.id).some((sub) => pathname === `/category/${sub.slug}`);

  return (
    <nav className="hd-nav hd-desktop" aria-label="প্রধান নেভিগেশন">
      <div className="hd-container hd-nav-inner">
        <Link to="/" className={`hd-nav-link ${pathname === "/" ? "hd-nav-link-active" : ""}`}>
          হোম
        </Link>

        {visible.map((cat) => {
          const subs = childrenOf(cat.id);
          return (
            <div key={cat.id} className="hd-nav-item">
              <Link
                to={`/category/${cat.slug}`}
                className={`hd-nav-link ${isActive(cat) ? "hd-nav-link-active" : ""}`}
              >
                {cat.name}
                {subs.length > 0 && <ChevronDown size={12} className="hd-nav-chevron" />}
              </Link>

              {subs.length > 0 && (
                <div className="hd-dropdown">
                  {subs.map((sub) => (
                    <Link key={sub.id} to={`/category/${sub.slug}`} className="hd-dropdown-item">
                      {sub.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {overflow.length > 0 && (
          <div className="hd-nav-item">
            <button type="button" className="hd-nav-link">
              আরও
              <ChevronDown size={12} className="hd-nav-chevron" />
            </button>
            <div className="hd-dropdown hd-dropdown-right hd-dropdown-wide">
              {overflow.map((cat) => (
                <div key={cat.id} className="hd-dropdown-group">
                  <Link to={`/category/${cat.slug}`} className="hd-dropdown-item hd-dropdown-parent">
                    {cat.name}
                  </Link>
                  {childrenOf(cat.id).map((sub) => (
                    <Link key={sub.id} to={`/category/${sub.slug}`} className="hd-dropdown-item hd-dropdown-child">
                      {sub.name}
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}
