import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import DataToolbar from "@/components/admin/DataToolbar";
import Pager, { usePaged } from "@/components/admin/Pager";
import StatusBadge from "@/components/admin/StatusBadge";
import "@/components/admin/dataPages.css";
import "@/components/common/ticketThread.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useAllTickets } from "@/hooks/admin/useTicketsAdmin";

const CHIPS = [
  { key: "", label: "সব" },
  { key: "open", label: "খোলা" },
  { key: "in_progress", label: "চলছে" },
  { key: "waiting_user", label: "উত্তরের অপেক্ষা" },
  { key: "resolved", label: "সমাধান" },
  { key: "closed", label: "বন্ধ" },
];

export default function TicketsIndexAdminPage() {
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const { data: tickets, isLoading, isError, refetch } = useAllTickets(statusFilter || undefined);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (tickets ?? []).filter((t) => !q || t.subject.toLowerCase().includes(q) || t.ticket_number.toLowerCase().includes(q));
  }, [tickets, search]);
  const { slice, pagerProps } = usePaged(filtered, 10);

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            সাপোর্ট টিকেট<span className="count">{(tickets?.length ?? 0).toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>পাঠকদের অভিযোগ ও প্রশ্ন — খোলা টিকেট আগে সামলান</p>
        </div>
      </div>

      <DataToolbar search={search} onSearch={setSearch} placeholder="নম্বর বা বিষয় খুঁজুন" chips={CHIPS} activeChip={statusFilter} onChip={setStatusFilter} />

      {filtered.length === 0 ? (
        <EmptyState title="কোনো টিকেট নেই" hint="এই ফিল্টারে কিছু পাওয়া যায়নি।" />
      ) : (
        <div className="data-box">
          <table className="admin-table dt">
            <thead>
              <tr>
                <th>টিকেট</th>
                <th>ধরন</th>
                <th>প্রায়োরিটি</th>
                <th>স্ট্যাটাস</th>
                <th>রিপ্লাই</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {slice.map((t) => (
                <tr key={t.id}>
                  <td>
                    <div className="cell-stack">
                      <Link to={`/admin/tickets/${t.id}`}>
                        <b>{t.subject}</b>
                      </Link>
                      <small>
                        <span className="code-pill">{t.ticket_number}</span>
                      </small>
                    </div>
                  </td>
                  <td>{t.issue_type}</td>
                  <td>
                    <StatusBadge status={t.priority} />
                  </td>
                  <td>
                    <StatusBadge status={t.status} />
                  </td>
                  <td className="cell-num">{t.replies.length.toLocaleString("bn-BD")}</td>
                  <td>
                    <Link to={`/admin/tickets/${t.id}`} className="btn-secondary btn-sm">
                      খুলুন
                    </Link>
                  </td>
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
