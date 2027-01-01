import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import "./states.css";

interface EmptyStateProps {
  title?: string;
  hint?: string;
  /** বোতামে ক্লিক করলে যে পাথে যাবে */
  actionTo?: string;
  actionLabel?: string;
  icon?: ReactNode;
}

export default function EmptyState({
  title = "এখনো কিছু নেই",
  hint,
  actionTo,
  actionLabel,
  icon = "▤",
}: EmptyStateProps) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon" aria-hidden="true">
        {icon}
      </div>
      <h3>{title}</h3>
      {hint && <p>{hint}</p>}
      {actionTo && actionLabel && (
        <Link to={actionTo} className="state-btn">
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
