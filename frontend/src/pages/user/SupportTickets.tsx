import { useState } from "react";
import { Link } from "react-router-dom";
import "@/components/common/ticketThread.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useCreateTicket, useMyTickets } from "@/hooks/useCompliance";
// import { formatDateTime } from "@/lib/utils";

const ISSUE_TYPES = ["billing", "technical", "content", "subscription", "account", "other"];

export default function SupportTicketsPage() {
  const { data: tickets, isLoading, isError } = useMyTickets();
  const createMutation = useCreateTicket();

  const [subject, setSubject] = useState("");
  const [issueType, setIssueType] = useState("technical");
  const [showForm, setShowForm] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { subject, issueType },
      {
        onSuccess: () => {
          setSubject("");
          setShowForm(false);
        },
      },
    );
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage message="টিকেট দেখতে লগইন করতে হবে।" />;

  return (
    <div className="support-page">
      <div className="admin-index-header">
        <h2>সাপোর্ট টিকেট</h2>
        <button className="btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? "বাতিল করো" : "+ নতুন টিকেট"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="admin-form">
          <label>
            বিষয়
            <input value={subject} onChange={(e) => setSubject(e.target.value)} required />
          </label>
          <label>
            সমস্যার ধরন
            <select value={issueType} onChange={(e) => setIssueType(e.target.value)}>
              {ISSUE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
            {createMutation.isPending ? "তৈরি হচ্ছে..." : "টিকেট খোলো"}
          </button>
        </form>
      )}

      <div className="tickets-list">
        {tickets?.map((ticket) => (
          <Link key={ticket.id} to={`/support/${ticket.id}`} className="ticket-list-item">
            <div>
              <p className="ticket-subject">{ticket.subject}</p>
              <span className="ticket-number">{ticket.ticket_number}</span>
            </div>
            <span className={`badge-status status-${ticket.status}`}>{ticket.status}</span>
          </Link>
        ))}
        {tickets?.length === 0 && <p>এখনো কোনো টিকেট নেই।</p>}
      </div>
    </div>
  );
}