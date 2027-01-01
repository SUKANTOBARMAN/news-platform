import { useParams } from "react-router-dom";
import "@/components/common/ticketThread.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import TicketThread from "@/components/common/TicketThread";
import { useCurrentUser } from "@/hooks/useAuth";
import { useMyTickets, useReplyToTicket } from "@/hooks/useCompliance";

export default function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const ticketId = Number(id);

  const { data: tickets, isLoading, isError } = useMyTickets();
  const { data: currentUser } = useCurrentUser();
  const replyMutation = useReplyToTicket();

  const ticket = tickets?.find((t) => t.id === ticketId);

  if (isLoading) return <Loading />;
  if (isError || !ticket) return <ErrorMessage message="টিকেট পাওয়া যায়নি।" />;

  return (
    <TicketThread
      ticket={ticket}
      currentUserId={currentUser?.id}
      onReply={(message) => replyMutation.mutate({ ticketId, message })}
      isReplying={replyMutation.isPending}
    />
  );
}