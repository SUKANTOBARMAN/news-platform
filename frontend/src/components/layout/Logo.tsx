import { Link } from "react-router-dom";

interface LogoProps {
  siteName: string;
}

export default function Logo({ siteName }: LogoProps) {
  return (
    <Link to="/" className="hd-logo">
      {siteName}
    </Link>
  );
}