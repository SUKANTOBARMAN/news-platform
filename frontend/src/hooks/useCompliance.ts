import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { createTicket, listMyTickets, replyToTicket } from "@/api/compliance";

export function useMyTickets() {
  const token = localStorage.getItem("access_token");
  return useQuery({
    queryKey: ["myTickets"],
    queryFn: listMyTickets,
    enabled: !!token,
  });
}

export function useCreateTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ subject, issueType, priority }: { subject: string; issueType: string; priority?: string }) =>
      createTicket(subject, issueType, priority),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myTickets"] });
    },
  });
}

export function useReplyToTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ticketId, message }: { ticketId: number; message: string }) =>
      replyToTicket(ticketId, message),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myTickets"] });
    },
  });
}