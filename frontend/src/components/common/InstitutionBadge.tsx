import { Link } from "react-router-dom";

interface InstitutionBadgeProps {
  name: string | null;
  slug: string | null;
}

export default function InstitutionBadge({ name, slug }: InstitutionBadgeProps) {
  if (!name || !slug) return null;
  return (
    <Link to={`/campus/${slug}`} className="inst-badge">
      🎓 {name}
    </Link>
  );
}