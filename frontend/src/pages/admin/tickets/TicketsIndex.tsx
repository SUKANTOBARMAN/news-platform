import { useState } from "react";
import { Link } from "react-router-dom";
import "@/components/common/ticketThread.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useAllTickets } from "@/hooks/admin/useTicketsAdmin";

const STATUS_FILTERS = ["", "open", "in_progress", "waiting_user", "resolved", "closed"];

export default function TicketsIndexAdminPage() {
  const [statusFilter, setStatusFilter] = useState("");
  const { data: tickets, isLoading, isError } = useAllTickets(statusFilter || undefined);

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>সব সাপোর্ট টিকেট</h2>

      <div className="filter-tabs">
        {STATUS_FILTERS.map((status) => (
          <button
            key={status || "all"}
            className={`filter-tab ${statusFilter === status ? "filter-tab-active" : ""}`}
            onClick={() => setStatusFilter(status)}
          >
            {status || "সব"}
          </button>
        ))}
      </div>

      <table className="admin-table">
        <thead>
          <tr>
            <th>টিকেট নাম্বার</th>
            <th>বিষয়</th>
            <th>ধরন</th>
            <th>প্রায়োরিটি</th>
            <th>স্ট্যাটাস</th>
            <th>রিপ্লাই</th>
            <th>অ্যাকশন</th>
          </tr>
        </thead>
        <tbody>
          {tickets?.map((ticket) => (
            <tr key={ticket.id}>
              <td>
                <code>{ticket.ticket_number}</code>
              </td>
              <td>{ticket.subject}</td>
              <td>{ticket.issue_type}</td>
              <td>
                <span className={`badge-priority priority-${ticket.priority}`}>{ticket.priority}</span>
              </td>
              <td>
                <span className={`badge-status status-${ticket.status}`}>{ticket.status}</span>
              </td>
              <td>{ticket.replies.length}</td>
              <td>
                <Link to={`/admin/tickets/${ticket.id}`}>দেখো</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {tickets?.length === 0 && <p>এই ফিল্টারে কোনো টিকেট নেই।</p>}
    </div>
  );
}