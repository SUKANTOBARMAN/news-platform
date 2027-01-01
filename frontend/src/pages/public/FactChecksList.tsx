import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useFactChecks } from "@/hooks/useIntegrity";
import { formatDateTime } from "@/lib/utils";
import { RATING_LABELS } from "@/types";
import "@/pages/public/misc.css"

export default function FactChecksListPage() {
  const { data: factChecks, isLoading, isError } = useFactChecks();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div>
      <h2>ফ্যাক্ট-চেক</h2>
      <p className="page-description">আমাদের সাংবাদিকরা ভাইরাল দাবি ও গুজব যাচাই করে দেখেন।</p>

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
      {factChecks?.length === 0 && <EmptyState title="এখনো কোনো ফ্যাক্ট-চেক নেই" hint="যাচাই শেষ হলে এখানে প্রকাশিত হবে।" />}
    </div>
  );
}