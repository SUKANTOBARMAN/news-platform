import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./dataPages.css";

export interface RowMenuItem {
  label: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}

interface RowActionsProps {
  editTo?: string;
  onEdit?: () => void;
  menu?: RowMenuItem[];
}

/** সারির ডানে: ✎ সম্পাদনা বোতাম + ⋯ আরও মেনু */
export default function RowActions({ editTo, onEdit, menu }: RowActionsProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <span className="row-actions" ref={ref}>
      {editTo && (
        <Link to={editTo} className="icon-btn" title="সম্পাদনা" aria-label="সম্পাদনা">
          ✎
        </Link>
      )}
      {onEdit && (
        <button type="button" className="icon-btn" title="সম্পাদনা" aria-label="সম্পাদনা" onClick={onEdit}>
          ✎
        </button>
      )}
      {menu && menu.length > 0 && (
        <span className="row-menu-wrap">
          <button type="button" className="icon-btn" aria-label="আরও" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            ⋯
          </button>
          {open && (
            <div className="row-menu" role="menu">
              {menu.map((m) => (
                <button
                  key={m.label}
                  type="button"
                  role="menuitem"
                  className={m.danger ? "is-danger" : ""}
                  disabled={m.disabled}
                  onClick={() => {
                    setOpen(false);
                    m.onClick();
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </span>
      )}
    </span>
  );
}
