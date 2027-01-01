import { Link } from "react-router-dom";
import "@/components/common/states.css";

export default function NotFoundPage() {
  return (
    <div className="not-found">
      <div className="not-found-code" aria-hidden="true">
        ৪০৪
      </div>
      <h2>পেজটি খুঁজে পাওয়া যায়নি</h2>
      <p>লিংকটি ভুল, অথবা পেজটি সরানো হয়েছে।</p>
      <Link to="/" className="state-btn">
        হোমপেজে ফিরুন
      </Link>
    </div>
  );
}
