import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import {
  addTicketTier,
  buyTicket,
  createEvent,
  getEventBySlug,
  listEvents,
  type EventCreatePayload,
} from "@/api/events";

export function useEvents() {
  return useQuery({
    queryKey: ["events"],
    queryFn: listEvents,
  });
}

export function useEvent(slug: string) {
  return useQuery({
    queryKey: ["event", slug],
    queryFn: () => getEventBySlug(slug),
    enabled: !!slug,
  });
}

export function useCreateEvent() {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (payload: EventCreatePayload) => createEvent(payload),
    onSuccess: (event) => {
      navigate(`/events/${event.slug}/manage`);
    },
  });
}

export function useAddTicketTier(eventId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      tierName,
      price,
      quantityAvailable,
    }: {
      tierName: string;
      price: number;
      quantityAvailable: number;
    }) => addTicketTier(eventId, tierName, price, quantityAvailable),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });
}

export function useBuyTicket(eventId: number) {
  return useMutation({
    mutationFn: ({
      ticketTierId,
      attendeeName,
      attendeeEmail,
    }: {
      ticketTierId: number;
      attendeeName: string;
      attendeeEmail: string;
    }) => buyTicket(eventId, ticketTierId, attendeeName, attendeeEmail),
  });
}