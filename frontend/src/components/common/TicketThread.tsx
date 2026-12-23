import { useState } from "react";

import { formatDateTime } from "@/lib/utils";
import type { SupportTicket } from "@/types";

interface TicketThreadProps {
  ticket: SupportTicket;
  currentUserId?: number;
  onReply: (message: string) => void;
  isReplying: boolean;
  showInternalNoteToggle?: boolean;
  onReplyWithNote?: (message: string, isInternalNote: boolean) => void;
}

export default function TicketThread({
  ticket,
  currentUserId,
  onReply,
  isReplying,
  showInternalNoteToggle,
  onReplyWithNote,
}: TicketThreadProps) {
  const [message, setMessage] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    if (showInternalNoteToggle && onReplyWithNote) {
      onReplyWithNote(message, isInternalNote);
    } else {
      onReply(message);
    }
    setMessage("");
    setIsInternalNote(false);
  }

  return (
    <div className="ticket-thread">
      <div className="ticket-thread-header">
        <div>
          <h3>{ticket.subject}</h3>
          <span className="ticket-number">{ticket.ticket_number}</span>
        </div>
        <div className="ticket-badges">
          <span className={`badge-priority priority-${ticket.priority}`}>{ticket.priority}</span>
          <span className={`badge-status status-${ticket.status}`}>{ticket.status}</span>
        </div>
      </div>

      <div className="ticket-replies">
        {ticket.replies.map((reply) => (
          <div
            key={reply.id}
            className={`ticket-reply ${reply.is_internal_note ? "reply-internal" : ""} ${
              reply.user_id === currentUserId ? "reply-mine" : ""
            }`}
          >
            {reply.is_internal_note && <span className="internal-label">ইন্টারনাল নোট</span>}
            <p>{reply.message}</p>
            <span className="reply-time">{formatDateTime(reply.created_at)}</span>
          </div>
        ))}
        {ticket.replies.length === 0 && <p className="no-replies">এখনো কোনো রিপ্লাই নেই।</p>}
      </div>

      {ticket.status !== "resolved" && ticket.status !== "closed" && (
        <form onSubmit={handleSubmit} className="ticket-reply-form">
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="রিপ্লাই লেখো..."
            rows={3}
            required
          />
          {showInternalNoteToggle && (
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={isInternalNote}
                onChange={(e) => setIsInternalNote(e.target.checked)}
              />
              ইন্টারনাল নোট (ইউজার দেখবে না)
            </label>
          )}
          <button type="submit" className="btn-primary" disabled={isReplying || !message.trim()}>
            {isReplying ? "পাঠানো হচ্ছে..." : "রিপ্লাই পাঠাও"}
          </button>
        </form>
      )}
    </div>
  );
}