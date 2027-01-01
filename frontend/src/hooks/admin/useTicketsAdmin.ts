import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { adminReplyToTicket, listAllTickets, resolveTicket } from "@/api/compliance";

export function useAllTickets(statusFilter?: string) {
  return useQuery({
    queryKey: ["admin", "tickets", statusFilter],
    queryFn: () => listAllTickets(statusFilter),
  });
}

export function useAdminReply() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      ticketId,
      message,
      isInternalNote,
    }: {
      ticketId: number;
      message: string;
      isInternalNote: boolean;
    }) => adminReplyToTicket(ticketId, message, isInternalNote),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "tickets"] });
    },
  });
}

export function useResolveTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ticketId: number) => resolveTicket(ticketId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "tickets"] });
    },
  });
}