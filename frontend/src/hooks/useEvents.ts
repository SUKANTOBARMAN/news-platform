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
import { uploadEventCover } from "@/api/uploads";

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
    mutationFn: async ({ cover, ...payload }: EventCreatePayload & { cover?: File | null }) => {
      const event = await createEvent(payload);
      if (cover) {
        try {
          return await uploadEventCover(event.id, cover);
        } catch {
          return event; // ছবি না গেলেও ইভেন্ট তৈরি হয়ে গেছে — পরে আবার দেওয়া যাবে
        }
      }
      return event;
    },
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