import { Link } from "react-router-dom";

import Pager, { usePaged } from "@/components/admin/Pager";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useFactChecks } from "@/hooks/useIntegrity";
import { formatDateTime } from "@/lib/utils";
import { RATING_LABELS } from "@/types";

const TONE: Record<string, string> = { true: "is-ok", mostly_true: "is-ok", half_true: "is-warn", unverifiable: "", mostly_false: "is-bad", false: "is-bad", misleading: "is-bad" };

export default function FactChecksIndexPage() {
  const { data: factChecks, isLoading, isError, refetch } = useFactChecks();
  const { slice, pagerProps } = usePaged(factChecks ?? [], 10);

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            ফ্যাক্ট-চেক<span className="count">{(factChecks?.length ?? 0).toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>যাচাই করা দাবি ও রেটিং</p>
        </div>
        <Link to="/editorial/factchecks/new" className="btn-primary">
          + নতুন ফ্যাক্ট-চেক
        </Link>
      </div>

      {(factChecks ?? []).length === 0 ? (
        <EmptyState title="এখনো কিছু প্রকাশিত হয়নি" hint="প্রথম ফ্যাক্ট-চেক লিখুন।" actionTo="/editorial/factchecks/new" actionLabel="নতুন ফ্যাক্ট-চেক" />
      ) : (
        <div className="data-box">
          <table className="admin-table dt">
            <thead>
              <tr>
                <th>দাবি</th>
                <th>রেটিং</th>
                <th>প্রকাশ</th>
              </tr>
            </thead>
            <tbody>
              {slice.map((fc) => (
                <tr key={fc.id}>
                  <td>
                    <div className="cell-stack">
                      <b>{fc.claim}</b>
                      {fc.claimant && <small>দাবিদার: {fc.claimant}</small>}
                    </div>
                  </td>
                  <td>
                    <span className={`st-badge ${TONE[fc.rating] ?? ""}`}>{RATING_LABELS[fc.rating] ?? fc.rating}</span>
                  </td>
                  <td>{fc.published_at ? formatDateTime(fc.published_at) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager {...pagerProps} />
        </div>
      )}
    </div>
  );
}
