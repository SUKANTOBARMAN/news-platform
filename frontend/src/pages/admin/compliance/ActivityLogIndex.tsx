import { useState } from "react";
import "@/pages/admin/adminExtras.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useActivityLogs } from "@/hooks/admin/useGdprAdmin";
import { formatDateTime } from "@/lib/utils";

export default function ActivityLogIndexPage() {
  const [actionFilter, setActionFilter] = useState("");
  const { data: logs, isLoading, isError } = useActivityLogs(
    actionFilter ? { action: actionFilter } : undefined,
  );

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>অ্যাক্টিভিটি লগ</h2>
      <p className="page-description">
        অ্যাডমিন/এডিটরদের গুরুত্বপূর্ণ একশনের অডিট ট্রেইল (আপাতত শুধু role assign/remove লগ হচ্ছে,
        ভবিষ্যতে আরও একশন যোগ করা যাবে)।
      </p>

      <input
        value={actionFilter}
        onChange={(e) => setActionFilter(e.target.value)}
        placeholder="action দিয়ে ফিল্টার করো (যেমন role.assigned)"
        className="log-filter-input"
      />

      <table className="admin-table">
        <thead>
          <tr>
            <th>একশন</th>
            <th>Entity</th>
            <th>পুরনো ডেটা</th>
            <th>নতুন ডেটা</th>
            <th>সময়</th>
          </tr>
        </thead>
        <tbody>
          {logs?.map((log) => (
            <tr key={log.id}>
              <td>
                <code>{log.action}</code>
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
      {logs?.length === 0 && <p>কোনো লগ পাওয়া যায়নি।</p>}
    </div>
  );
}