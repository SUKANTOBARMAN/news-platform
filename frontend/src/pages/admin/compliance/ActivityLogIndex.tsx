import { useState } from "react";

import DataToolbar from "@/components/admin/DataToolbar";
import Pager, { usePaged } from "@/components/admin/Pager";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useActivityLogs } from "@/hooks/admin/useGdprAdmin";
import { formatDateTime } from "@/lib/utils";

export default function ActivityLogIndexPage() {
  const [actionFilter, setActionFilter] = useState("");
  const { data: logs, isLoading, isError, refetch } = useActivityLogs(actionFilter ? { action: actionFilter } : undefined);
  const { slice, pagerProps } = usePaged(logs ?? [], 12);

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>অ্যাক্টিভিটি লগ</h2>
          <p>অ্যাডমিন ও এডিটরদের গুরুত্বপূর্ণ কাজের হিসাব (এখন রোল দেওয়া/সরানো লগ হয়)</p>
        </div>
      </div>

      <DataToolbar search={actionFilter} onSearch={setActionFilter} placeholder="একশন লিখে ফিল্টার করুন (যেমন role.assigned)" />

      {(logs ?? []).length === 0 ? (
        <EmptyState title="কোনো লগ নেই" hint="অন্য একশন দিয়ে চেষ্টা করুন।" />
      ) : (
        <div className="data-box">
          <table className="admin-table dt">
            <thead>
              <tr>
                <th>একশন</th>
                <th>কোথায়</th>
                <th>আগে</th>
                <th>পরে</th>
                <th>সময়</th>
              </tr>
            </thead>
            <tbody>
              {slice.map((log) => (
                <tr key={log.id}>
                  <td>
                    <span className="code-pill">{log.action}</span>
                  </td>
                  <td>
                    {log.entity_type} #{log.entity_id}
                  </td>
                  <td>
                    <code className="log-data">{log.old_data ? JSON.stringify(log.old_data) : "—"}</code>
                  </td>
                  <td>
                    <code className="log-data">{log.new_data ? JSON.stringify(log.new_data) : "—"}</code>
                  </td>
                  <td>{formatDateTime(log.created_at)}</td>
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
