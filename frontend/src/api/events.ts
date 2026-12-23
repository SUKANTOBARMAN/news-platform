import { apiClient } from "@/api/client";
import type { Event, EventAttendee, TicketTier } from "@/types";

// ── Public ──

export async function listEvents(): Promise<Event[]> {
  const { data } = await apiClient.get<Event[]>("/public/events/");
  return data;
}

export async function getEventBySlug(slug: string): Promise<Event> {
  const { data } = await apiClient.get<Event>(`/public/events/${slug}`);
  return data;
}

// ── User (তৈরি + টিকেট কেনা) ──

export interface EventCreatePayload {
  title: string;
  slug: string;
  start_time: string;
  end_time: string;
  venue_name?: string;
  is_virtual?: boolean;
}

export async function createEvent(payload: EventCreatePayload): Promise<Event> {
  const { data } = await apiClient.post<Event>("/user/events/", payload);
  return data;
}

export async function addTicketTier(
  eventId: number,
  tierName: string,
  price: number,
  quantityAvailable: number,
): Promise<TicketTier> {
  const { data } = await apiClient.post<TicketTier>(`/user/events/${eventId}/tiers`, {
    tier_name: tierName,
    price,
    quantity_available: quantityAvailable,
  });
  return data;
}

export async function buyTicket(
  eventId: number,
  ticketTierId: number,
  attendeeName: string,
  attendeeEmail: string,
): Promise<EventAttendee> {
  const { data } = await apiClient.post<EventAttendee>(`/user/events/${eventId}/buy-ticket`, {
    ticket_tier_id: ticketTierId,
    attendee_name: attendeeName,
    attendee_email: attendeeEmail,
  });
  return data;
}