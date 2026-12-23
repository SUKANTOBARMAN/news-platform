import { Link } from "react-router-dom";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useFactChecks } from "@/hooks/useIntegrity";
import { formatDateTime } from "@/lib/utils";
import { RATING_LABELS } from "@/types";

export default function FactChecksIndexPage() {
  const { data: factChecks, isLoading, isError } = useFactChecks();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <div className="admin-index-header">
        <h2>ফ্যাক্ট-চেক</h2>
        <Link to="/editorial/factchecks/new" className="btn-primary">
          + নতুন ফ্যাক্ট-চেক
        </Link>
      </div>

      <div className="factchecks-list">
        {factChecks?.map((fc) => (
          <div key={fc.id} className={`factcheck-card rating-${fc.rating}`}>
            <span className="rating-badge">{RATING_LABELS[fc.rating] ?? fc.rating}</span>
            <h3>{fc.claim}</h3>
            {fc.claimant && <p className="claimant">দাবিদার: {fc.claimant}</p>}
            <p>{fc.review_body}</p>
            {fc.published_at && <span className="factcheck-date">{formatDateTime(fc.published_at)}</span>}
          </div>
        ))}
      </div>
      {factChecks?.length === 0 && <p>এখনো কোনো ফ্যাক্ট-চেক প্রকাশিত হয়নি।</p>}
    </div>
  );
}