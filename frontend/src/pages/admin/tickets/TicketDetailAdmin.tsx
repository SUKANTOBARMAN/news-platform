import { useParams } from "react-router-dom";
import "@/components/common/ticketThread.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import TicketThread from "@/components/common/TicketThread";
import { useAdminReply, useAllTickets, useResolveTicket } from "@/hooks/admin/useTicketsAdmin";
import { useCurrentUser } from "@/hooks/useAuth";

export default function TicketDetailAdminPage() {
  const { id } = useParams<{ id: string }>();
  const ticketId = Number(id);

  const { data: tickets, isLoading, isError } = useAllTickets();
  const { data: currentUser } = useCurrentUser();
  const replyMutation = useAdminReply();
  const resolveMutation = useResolveTicket();

  const ticket = tickets?.find((t) => t.id === ticketId);

  if (isLoading) return <Loading />;
  if (isError || !ticket) return <ErrorMessage message="টিকেট পাওয়া যায়নি।" />;

  return (
    <div>
      {ticket.status !== "resolved" && (
        <button
          className="btn-secondary resolve-button"
          onClick={() => resolveMutation.mutate(ticketId)}
          disabled={resolveMutation.isPending}
        >
          {resolveMutation.isPending ? "রিজলভ হচ্ছে..." : "✓ রিজলভড হিসেবে চিহ্নিত করো"}
        </button>
      )}

      <TicketThread
        ticket={ticket}
        currentUserId={currentUser?.id}
        onReply={() => {}}
        isReplying={replyMutation.isPending}
        showInternalNoteToggle
        onReplyWithNote={(message, isInternalNote) =>
          replyMutation.mutate({ ticketId, message, isInternalNote })
        }
      />
    </div>
  );
}